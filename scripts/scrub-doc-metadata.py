"""Removes the Office account (author / last saved by / company) from the generated test documents.
.docx: rewrites docProps/core.xml and app.xml. .doc: overwrites any e-mail address that is not an
example.* address with same-length filler, so the file layout is unchanged. Run after make-doc-fixtures.ps1."""
import glob, io, os, re, sys, zipfile

ROOT = os.path.join(os.path.dirname(__file__), '..', 'tests', 'fixtures', 'docs')
NEUTRAL = 'CareerPath test data'

def scrub_docx(path):
    src = zipfile.ZipFile(path)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as out:
        for item in src.infolist():
            data = src.read(item.filename)
            if item.filename in ('docProps/core.xml', 'docProps/app.xml'):
                x = data.decode('utf8')
                for tag in ('dc:creator', 'cp:lastModifiedBy', 'Company', 'Manager'):
                    x = re.sub(rf'<{tag}>[^<]*</{tag}>', f'<{tag}>{NEUTRAL}</{tag}>', x)
                data = x.encode('utf8')
            out.writestr(item, data)
    src.close()
    open(path, 'wb').write(buf.getvalue())

EMAIL = rb'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'
def scrub_doc(path):
    b = bytearray(open(path, 'rb').read())
    def blank(m):
        s = m.group(0)
        return s if b'@example.' in s.lower() else b'x' * len(s)
    b = bytearray(re.sub(EMAIL, blank, bytes(b)))
    # UTF-16 copies
    u = bytes(b)
    for m in re.finditer(rb'(?:[A-Za-z0-9._%+-]\x00)+@\x00(?:[A-Za-z0-9.-]\x00)+', u):
        s = m.group(0).replace(b'\x00', b'')
        if b'@example.' not in s.lower():
            b[m.start():m.end()] = b'x\x00' * (len(m.group(0)) // 2)
    open(path, 'wb').write(bytes(b))

for f in glob.glob(os.path.join(ROOT, '*.docx')): scrub_docx(f)
for f in glob.glob(os.path.join(ROOT, '*.doc')): scrub_doc(f)
print('scrubbed', len(glob.glob(os.path.join(ROOT, '*.doc*'))), 'Word files')
