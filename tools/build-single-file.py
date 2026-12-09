"""Optional: combine index.html + css/ + js/ into one self-contained HTML file.

Usage (from the repository folder):   python tools/build-single-file.py
Writes dist/Dieline_Generator.html — handy when you want to send just one file.
"""
import os, re

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html = open(os.path.join(root, 'index.html'), encoding='utf-8').read()

def inline_css(m):
    return '<style>\n' + open(os.path.join(root, m.group(1)), encoding='utf-8').read() + '</style>'

def inline_js(m):
    return '<script>\n' + open(os.path.join(root, m.group(1)), encoding='utf-8').read() + '</script>'

html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', inline_css, html)
html = re.sub(r'<script src="([^"]+)"></script>', inline_js, html)
os.makedirs(os.path.join(root, 'dist'), exist_ok=True)
out = os.path.join(root, 'dist', 'Dieline_Generator.html')
open(out, 'w', encoding='utf-8').write(html)
print('Wrote', out, f'({len(html) // 1024} KB)')
