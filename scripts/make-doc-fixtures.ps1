# Builds the synthetic PDF / Word test documents in tests/fixtures/docs from the HTML in tests/fixtures/docs/src.
# Needs Microsoft Edge (PDF) and Microsoft Word (DOCX / DOC). All content is made up for testing.
$ErrorActionPreference = 'Stop'
$src = Join-Path $PSScriptRoot '..\tests\fixtures\docs\src' | Resolve-Path
$out = Join-Path $PSScriptRoot '..\tests\fixtures\docs' | Resolve-Path
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
foreach ($n in 'dmc-hssc', 'dmc-multipage', 'dmc-scanned', 'cv-europass-filled', 'cv-graduate-2page') {
  # Edge logs harmless messages to stderr, so run it as a separate process and wait
  Start-Process -FilePath $edge -Wait -WindowStyle Hidden -ArgumentList '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--allow-file-access-from-files', "--print-to-pdf=$out\$n.pdf", "file:///$src/$n.html"
}
$word = New-Object -ComObject Word.Application
$word.Visible = $false
try {
  foreach ($n in 'dmc-hssc', 'cv-europass-filled') {
    $d = $word.Documents.Open("$src\$n.html")
    $d.SaveAs2("$out\$n.docx", 16)   # wdFormatXMLDocument
    $d.SaveAs2("$out\$n.doc", 0)     # wdFormatDocument (Word 97-2003)
    $d.Close($false)
  }
} finally { $word.Quit() }
python (Join-Path $PSScriptRoot 'scrub-doc-metadata.py')
Get-ChildItem $out -File | Select-Object Name, Length
