"""Prépare la police des fichiers PDF : Geist, réduite aux caractères du français.

À relancer seulement si la police ou la liste de caractères change :
    pip install fonttools && python scripts/generate-pdf-fonts.py

Écrit `public/fonts/bilan-*.ttf` et les mesures dont le PDF a besoin (`font-metrics.json`).
"""

import json
import shutil
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "node_modules/geist/dist/fonts/geist-sans"
FONTS = ROOT / "public/fonts"
METRICS = ROOT / "src/services/pdf/font-metrics.json"

# Les 256 codes d'une police PDF simple : ceux de Windows-1252, plus le vrai signe moins
# à la place d'un code inutilisé (voir `fonts.ts`).
MINUS_CODE = 0x81
CODES = {code: bytes([code]).decode("cp1252", "ignore") for code in range(0x20, 0x100) if code != 0x7F}
CODES[MINUS_CODE] = "\u2212"


def prepare(source: Path, target: Path) -> dict:
    font = TTFont(source)
    cmap = font.getBestCmap()
    glyphs = {code: cmap.get(ord(char)) if char else None for code, char in CODES.items()}
    # Le trait d'union facultatif n'a pas de dessin : il devient un trait d'union.
    glyphs[0xAD] = cmap[ord("-")]

    # Chiffres de même largeur : les montants s'alignent en colonne.
    features = font["GSUB"].table.FeatureList.FeatureRecord
    lookups = font["GSUB"].table.LookupList.Lookup
    tabular = {}
    for record in features:
        if record.FeatureTag == "tnum":
            for index in record.Feature.LookupListIndex:
                for table in lookups[index].SubTable:
                    tabular.update(getattr(table, "mapping", None) or getattr(table.ExtSubTable, "mapping", {}))
    for code in range(ord("0"), ord("9") + 1):
        glyphs[code] = tabular[glyphs[code]]

    for table in font["cmap"].tables:
        if table.isUnicode():
            for code, char in CODES.items():
                if char and glyphs[code]:
                    table.cmap[ord(char)] = glyphs[code]

    options = subset.Options()
    options.layout_features = []
    options.hinting = False
    # Certains lecteurs cherchent le signe moins par son nom.
    options.glyph_names = True
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.drop_tables += ["GSUB", "GPOS", "GDEF", "meta", "gasp"]
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=[ord(char) for char in CODES.values() if char])
    advance = font["hmtx"]
    widths = [advance[glyphs[code]][0] if glyphs.get(code) else 0 for code in range(0x20, 0x100)]
    subsetter.subset(font)
    font.save(target)
    # « zero.tf » redevient « zero » : ces chiffres sont maintenant les seuls de la police.
    named = TTFont(target)
    named.setGlyphOrder([name.removesuffix(".tf") for name in named.getGlyphOrder()])
    named["post"].compile(named)
    named.save(target)

    head, os2 = font["head"], font["OS/2"]
    assert head.unitsPerEm == 1000
    return {
        "name": font["name"].getDebugName(6),
        "ascent": os2.sTypoAscender,
        "descent": os2.sTypoDescender,
        "capHeight": os2.sCapHeight,
        "box": [head.xMin, head.yMin, head.xMax, head.yMax],
        "weight": os2.usWeightClass,
        "widths": widths,
    }


FONTS.mkdir(exist_ok=True)
metrics = {
    name: prepare(SOURCE / f"Geist-{weight}.ttf", FONTS / f"bilan-{name}.ttf")
    for name, weight in (("regular", "Regular"), ("bold", "Bold"))
}
METRICS.write_text(json.dumps(metrics, separators=(",", ":")) + "\n")
# La licence de Geist (SIL Open Font License) accompagne toute copie de la police.
license_file = next((ROOT / "node_modules/geist").glob("LICENSE*"))
shutil.copyfile(license_file, FONTS / "LICENSE-Geist.txt")
for file in sorted(FONTS.iterdir()):
    print(file.relative_to(ROOT), file.stat().st_size)
