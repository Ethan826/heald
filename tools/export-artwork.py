#!/usr/bin/env python3
"""Render The First Pass from its SVG master to a PNG or JPEG."""

import argparse
from pathlib import Path
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

SVG = "http://www.w3.org/2000/svg"
MASTER = Path(__file__).resolve().parents[1] / "docs/artwork/the-first-pass.svg"
SQUARE_CENTER = 648


def positive_pixels(value):
    pixels = int(value)
    if pixels <= 0:
        raise argparse.ArgumentTypeError("dimensions must be positive")
    return pixels


def find_element(root, element_id):
    return root.find(f".//*[@id='{element_id}']")


def artwork_svg(options):
    ET.register_namespace("", SVG)
    root = ET.parse(MASTER).getroot()
    _, _, source_width, source_height = map(float, root.get("viewBox").split())
    square = options.layout == "square" or (
        options.layout == "auto" and options.width == options.height
    )
    composition_width = source_height if square else source_width
    center = SQUARE_CENTER if square else source_width / 2
    ratio = options.width / options.height
    width = max(composition_width, source_height * ratio)
    height = max(source_height, composition_width / ratio)
    left = center - width / 2
    top = (source_height - height) / 2
    root.set("viewBox", f"{left:.10g} {top:.10g} {width:.10g} {height:.10g}")
    root.set("width", str(options.width))
    root.set("height", str(options.height))
    root.set("preserveAspectRatio", "none")
    root.set("data-theme", options.theme)

    field = find_element(root, "paper-field")
    # Carry the paper past the viewport edge to avoid antialiasing the matte.
    paper_bounds = (left - 2, top - 2, width + 4, height + 4)
    for key, value in zip(("x", "y", "width", "height"), paper_bounds):
        field.set(key, f"{value:.10g}")
    if square:
        find_element(root, "print-frame").set("display", "none")
    if options.transparent:
        root.remove(find_element(root, "ground"))
    return ET.tostring(root, encoding="utf-8")


def render(options, rasterizer, image_magick):
    # Stage the output beside its destination so a failed render leaves it intact.
    with tempfile.TemporaryDirectory(dir=options.output.parent) as folder:
        png = Path(folder) / "render.png"
        subprocess.run(
            [rasterizer, "--format=png", "--output", str(png)],
            input=artwork_svg(options),
            check=True,
        )
        result = png
        if image_magick:
            result = Path(folder) / "render.jpg"
            subprocess.run(
                [image_magick, str(png), "-alpha", "off", "-sampling-factor",
                 "4:4:4", "-quality", "94", str(result)],
                check=True,
            )
        result.replace(options.output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--theme", choices=("light", "dark"), required=True)
    parser.add_argument("--width", type=positive_pixels, required=True)
    parser.add_argument("--height", type=positive_pixels, required=True)
    parser.add_argument(
        "--layout", choices=("auto", "wide", "square"), default="auto",
        help="use the full scene or a close crop (auto crops square outputs)",
    )
    parser.add_argument("--transparent", action="store_true", help="omit the PNG paper background")
    parser.add_argument("output", type=Path, help="destination ending in .png, .jpg or .jpeg")
    options = parser.parse_args()

    extension = options.output.suffix.lower()
    if extension not in {".png", ".jpg", ".jpeg"}:
        parser.error("output must end in .png, .jpg or .jpeg")
    jpeg = extension != ".png"
    if options.transparent and jpeg:
        parser.error("--transparent requires PNG output")

    rasterizer = shutil.which("rsvg-convert")
    if not rasterizer:
        parser.error("rsvg-convert (librsvg) is required")
    image_magick = shutil.which("magick") if jpeg else None
    if jpeg and not image_magick:
        parser.error("magick (ImageMagick) is required for JPEG output")

    try:
        render(options, rasterizer, image_magick)
    except (OSError, subprocess.CalledProcessError) as error:
        parser.exit(1, f"Artwork export failed: {error}\n")


if __name__ == "__main__":
    main()
