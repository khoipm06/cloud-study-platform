import io
import subprocess
import sys
import zipfile

from openpyxl import Workbook
from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation
from pptx.util import Inches

EXPECTED = "Storage checkpoint M-417"

def check(extension, data, expected=EXPECTED):
    result = subprocess.run(
        [sys.executable, "scripts/convert-document.py", extension],
        input=data, capture_output=True, check=True, timeout=22,
    )
    assert expected in result.stdout.decode(), (extension, result.stdout)
    print("PASS standalone document converter " + extension)

def encoded(write):
    stream = io.BytesIO()
    write(stream)
    return stream.getvalue()

def word(stream):
    with zipfile.ZipFile(stream, "w") as package:
        package.writestr("[Content_Types].xml", """<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
          <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
          <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
        </Types>""")
        package.writestr("_rels/.rels", """<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
          <Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
        </Relationships>""")
        package.writestr("word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'
                         + EXPECTED + '</w:t></w:r></w:p></w:body></w:document>')

check("docx", encoded(word))
workbook = Workbook()
workbook.active.append([EXPECTED])
check("xlsx", encoded(workbook.save))
slides = Presentation()
slide = slides.slides.add_slide(slides.slide_layouts[6])
slide.shapes.add_textbox(Inches(1), Inches(1), Inches(8), Inches(1)).text = EXPECTED
check("pptx", encoded(slides.save))

image = Image.new("RGB", (900, 160), "white")
ImageDraw.Draw(image).text((30, 50), EXPECTED, fill="black", font=ImageFont.load_default(size=48))
for extension, image_format in (("png", "PNG"), ("jpg", "JPEG"), ("webp", "WEBP"), ("pdf", "PDF")):
    check(extension, encoded(lambda target: image.save(target, format=image_format)))

bad = subprocess.run([sys.executable, "scripts/convert-document.py", "docx"],
                     input=b"plain text with .docx extension", capture_output=True, timeout=6)
assert bad.returncode != 0 and not bad.stdout
print("PASS standalone document converter rejects a mismatched Office package")
