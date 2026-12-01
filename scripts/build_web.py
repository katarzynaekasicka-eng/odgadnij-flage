#!/usr/bin/env python3
"""Compile the complete bilingual game into one offline HTML file and a ZIP."""
from pathlib import Path
import argparse, base64, re, zipfile
ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ('assets.js', 'flags.js', 'i18n.js', 'game.js')
def standalone(root=ROOT):
    html = (root / 'index.html').read_text(encoding='utf-8')
    if 'data-standalone' in html and '<script src=' not in html:
        return html
    if 'data-standalone' not in html:
        html = html.replace('<html ', '<html data-standalone ', 1)
    styles = re.compile(r'<link rel="stylesheet" href="\./neon.css(?:\?[^\"]*)?">')
    html, count = styles.subn(lambda m:'<style>\n'+(root/'neon.css').read_text(encoding='utf-8')+'\n</style>', html)
    assert count == 1, 'Expected one stylesheet'
    for name in SCRIPTS:
        pattern = r'<script src="\./'+re.escape(name)+r'(?:\?[^\"]*)?" defer></script>'
        html, count = re.subn(pattern, '', html)
        assert count == 1, 'Missing script '+name
    html = re.sub(r'\s*<link rel="(?:manifest|apple-touch-icon)"[^>]*>', '', html)
    favicon = 'data:image/png;base64,'+base64.b64encode((root/'icon-48.png').read_bytes()).decode()
    html = html.replace('./icon-48.png', favicon)
    scripts = ''.join('<script>\n'+(root/name).read_text(encoding='utf-8')+'\n</script>\n' for name in SCRIPTS)
    html = html.replace('</body>',scripts+'</body>')
    assert '<script src=' not in html and '<link rel="stylesheet"' not in html
    return html

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--output-dir',type=Path,default=ROOT/'dist');args=parser.parse_args();args.output_dir.mkdir(parents=True,exist_ok=True)
    html=standalone();(args.output_dir/'index.html').write_text(html,encoding='utf-8')
    with zipfile.ZipFile(args.output_dir/'Odgadnij_Flage_PL_EN.zip','w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        z.writestr('index.html',html)
        z.writestr('.nojekyll','')
        z.writestr('README.txt','ODGADNIJ FLAGĘ / GUESS THE FLAG — PL / EN\n\nPL: Rozpakuj ZIP i otwórz index.html w przeglądarce. Gra zawiera oba języki, wszystkie flagi i grafikę. Nie wymaga internetu.\nEN: Extract the ZIP and open index.html in your browser. Both languages, flags and artwork are included. No internet connection is required.\n\nGitHub: https://github.com/katarzynaekasicka-eng/odgadnij-flage\n')
    with zipfile.ZipFile(args.output_dir/'Odgadnij_Flage_PL_EN.zip') as z:assert z.testzip() is None
    print(args.output_dir/'Odgadnij_Flage_PL_EN.zip')
if __name__=='__main__':main()
