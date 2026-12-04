"""Rebuild the standalone HTML. Python standard library only."""
from pathlib import Path

def main():
    src = Path(__file__).resolve().parent
    html = (src / "shell.html").read_text(encoding="utf-8")
    for marker, filename in [("/*ENGINE*/", "engine.js"), ("/*MESH*/", "meshes.json"), ("/*FLOW_MESH*/", "flow_meshes.json"), ("/*SURFACE*/", "surface.js"), ("/*SEW_DATA*/", "sewing_data.json"), ("/*SEWING*/", "sewing.js"), ("/*MUSIC*/", "music.js"), ("/*CONSTRUCTION*/", "construction.js"), ("/*PLAY*/", "play.js"), ("/*QUESTS*/", "quests.json"), ("/*CHALLENGES*/", "challenges.js"), ("/*CABINET*/", "cabinet.js"), ("/*APP*/", "app.js")]:
        html = html.replace(marker, (src / filename).read_text(encoding="utf-8"))
    output = src.parent / "index.html"
    output.write_text(html, encoding="utf-8")
    print(f"Built {output.name}: {output.stat().st_size:,} bytes")

if __name__ == "__main__":
    main()
