"""Extract the 'About the product' text of a Nahdi Online product page into known sections.
Returns {'desc','use','ingr','warn','feat','facts'} (only the ones present) or None.
The page's own words are kept as they are (HTML removed); nothing is invented or rewritten."""
import re, html as H

HEADS = [  # (key, regex for a heading line, Arabic + English as the pages write them)
    ('desc', r'(وصف المنتج|نبذة عن المنتج|عن المنتج|product description|description|overview)'),
    ('use', r'(كيفية ال[إا]ستخدام|طريقة ال[إا]ستخدام|إرشادات ال[إا]ستخدام|ارشادات ال[إا]ستخدام|الاستعمال|how to use|directions( for use)?|usage|dosage)'),
    ('ingr', r'(المكونات|المكونات الفعالة|المادة الفعالة|ingredients|active ingredients?|key ingredients)'),
    ('warn', r'(التحذيرات( والإحتياطات| والاحتياطات)?|تحذيرات|الاحتياطات|احتياطات|warnings?( and cautions| & precautions| and precautions)?|cautions?|precautions)'),
    ('feat', r'(المميزات|الفوائد|المزايا|الخصائص|features|benefits|key benefits|key features)'),
    ('facts', r'(تفاصيل المنتج|product details)'),
]
HEAD_RE = [(k, re.compile(r'^\s*' + p + r'\s*[:：]?\s*(.*)$', re.I)) for k, p in HEADS]


def _text(s):
    s = re.sub(r'<br\s*/?>', '\n', s, flags=re.I)
    s = re.sub(r'</(p|li|div|h\d|ul|ol)>', '\n', s, flags=re.I)
    s = re.sub(r'<li[^>]*>', '\n• ', s, flags=re.I)
    s = re.sub(r'<[^>]+>', '', s)
    s = H.unescape(s).replace('\xa0', ' ')
    lines = [re.sub(r'\s+', ' ', l).strip() for l in s.split('\n')]
    out = []
    for l in lines:
        if l in ('·', '•', '-'):
            out.append('•'); continue
        if out and out[-1] == '•':
            out[-1] = '• ' + l; continue
        out.append(l)
    # a line cut in the middle of a sentence (old Word copy) is joined back
    j = []
    for l in out:
        if j and l and j[-1] and not re.search(r'[.:!؟?。•:]$', j[-1]) and not l.startswith('•') and len(j[-1]) > 40 and not _head(l):
            j[-1] += ' ' + l
        else:
            j.append(l)
    return [l for l in j]


def _head(line):
    line = line.lstrip('•· ').strip()
    if len(line) > 60:
        return None
    for k, r in HEAD_RE:
        m = r.match(line)
        if m:
            return k, m.groups()[-1].strip()
    return None


def extract(page):
    m = re.search(r'<div class="pdp-about-section">(.*?)</div></div></div>', page, re.S)
    if not m:
        return None
    lines = _text(m.group(1))
    sec = {}; cur = 'desc'
    for l in lines:
        h = _head(l)
        if h:
            cur, rest = h
            if rest:
                sec.setdefault(cur, []).append(rest)
            continue
        sec.setdefault(cur, []).append(l)
    out = {}
    for k, v in sec.items():
        v = [x for x in v]
        while v and re.match(r'^[^\w]*\w{0,12}( \w{0,12})?\s*[:：]\s*$', v[0]) and len(v[0]) < 25:
            v.pop(0)  # a heading fragment such as "& Warnings:" / "واحتياطات:"
        t = '\n'.join(v).strip()
        t = re.sub(r'\n\n(?=• )', '\n', t)  # no empty line between bullet points
        t = re.sub(r'\n{3,}', '\n\n', t)
        if t and t != '•':
            out[k] = t
    if 'facts' in out:
        facts = []
        for l in out.pop('facts').split('\n'):
            l = l.lstrip('• ').strip()
            if ':' in l:
                a, b = l.split(':', 1)
                if a.strip() and b.strip():
                    facts.append([a.strip(), b.strip()])
        if facts:
            out['facts'] = facts
    return out or None
