"""Run with an installed Playwright and Chromium:
  xvfb-run -a python src/test_render.py
Software SwiftShader still executes the real WebGL shader compiler.
"""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

html=(Path(__file__).resolve().parents[1]/"index.html").read_text(encoding="utf-8")
with sync_playwright() as p:
    for inject_failure in (False, True):
        browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"), headless=False,
            args=["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        page=browser.new_page(viewport={"width":1440,"height":1080})
        errors=[]
        page.on("pageerror", lambda e: errors.append(str(e)))
        assert page.evaluate("()=>!!document.createElement('canvas').getContext('webgl')"), "WebGL unavailable: use Xvfb or a graphics-enabled session."
        if inject_failure:
            page.evaluate("""()=>{const original=WebGLRenderingContext.prototype.shaderSource;
              WebGLRenderingContext.prototype.shaderSource=function(shader,source){
                if(source.includes('uniform float uUnlit'))source+='\\n deliberate_invalid_glsl ;';
                return original.call(this,shader,source);
              };}""")
        page.set_content(html)
        page.locator('[data-view="surface"]').click()
        page.locator('#solidButton').click()
        page.wait_for_timeout(250)
        info=page.evaluate("WTTest.rendererInfo()")
        assert info['mode']==('software' if inject_failure else 'webgl'), info
        assert page.locator('#softGL' if inject_failure else '#gl').is_visible()
        page.locator('#run').click();page.wait_for_timeout(400);page.locator('#run').click()
        assert page.evaluate("WTTest.getState().A.t")>0
        assert not errors, errors
        print("PASS", "shader failure fallback" if inject_failure else "real WebGL", info)
        browser.close()
