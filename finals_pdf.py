"""Print the solved past finals in chapter F3 as one PDF per paper.

Usage: python build.py && python finals_pdf.py <output folder>
Needs Playwright with Chromium. The pages come from dist/index.html, so the PDFs always match the site.
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

PAPERS = {"261": "Spring 2026", "253": "Fall 2025", "252": "Summer 2025", "251": "Spring 2025", "243": "Fall 2024"}
CSS = """
@page { size: A4 landscape; margin: 11mm 12mm; }
html, body { background: #fff !important; } body { font-size: 14px; } body::before { display: none; }
.pp { break-before: page; } .pp h1 { font-size: 23px; margin: 0 0 8px; } .cover h1 { font-size: 30px; margin: 0 0 6px; } .cover { margin-bottom: 14px; }
.pp p, .pp li, .cover p { max-width: none; margin: 5px 0; } .exq { padding: 8px 14px 4px; margin: 0 0 8px; break-inside: avoid; }
.dpwrap { border: 0; padding: 0; overflow: visible; } svg.dp { width: 100%; min-width: 0; max-height: 112mm; } .sigs { margin: 6px 0; }
.stages { columns: 2; column-gap: 26px; font-size: 13px; padding-left: 20px; margin: 6px 0; } .stages li { break-inside: avoid; }
.box { break-inside: avoid; margin: 8px 0; padding: 8px 14px; } .ans, .ans table, table.t, .sigs, .dpout { break-inside: avoid; } h3 { margin: 12px 0 4px; font-size: 16px; break-after: avoid; }
table.t { font-size: 13px; margin: 6px 0; } table.t td, table.t th { padding: 3px 10px; } pre.code { font-size: 12.5px; line-height: 1.35; padding: 8px 14px; margin: 6px 0; break-inside: avoid; }
"""
JS = """
([paper, term, css]) => {
  const src = [...document.querySelectorAll('.topic-page')].filter(p => window.PAPER_IDS(p.id) === paper);
  const out = document.createElement('div');
  out.innerHTML = '<div class="cover"><h1>CSE 3313 Final ' + paper + ', ' + term + ': solution of the single-cycle part</h1><p>Covers the datapath and single-cycle time questions only. Pipelining and cache memory are not solved here. ' +
    (paper === '251' || paper === '243' ? 'These answers are the study guide’s own working, not an official key.' : 'Question 1 follows Lecture 9; the Question 2 answer is the study guide’s own working, not an official key.') +
    '</p><p>Step-by-step version: spicyfalcon619.github.io/cse3313-ca-guide/#f03</p></div>';
  src.forEach((p, i) => {
    const s = document.createElement('section'); s.className = i ? 'pp' : 'pp first'; if (!i) s.style.breakBefore = 'auto';
    s.innerHTML = '<h1>' + p.dataset.title.replace(/</g, '&lt;') + '</h1>';
    p.querySelectorAll('.card').forEach(c => [...c.children].forEach(el => {
      if (el.matches('details')) {
        const t = el.querySelector('summary').textContent; if (/^(Hint|Which real)/.test(t)) return;
        s.insertAdjacentHTML('beforeend', '<h3>' + t + '</h3>'); s.append(el.querySelector('.ans').cloneNode(true)); return;
      }
      if (el.matches('.ctitle')) { if (el.textContent !== 'Worked answer') s.insertAdjacentHTML('beforeend', '<h3>' + el.textContent + '</h3>'); return; }
      if (el.matches('.runbox')) { s.append(el.querySelector('pre').cloneNode(true)); return; }
      if (el.dataset.tool === 'datapath') {
        const sp = Datapath.spec(el.dataset.list), all = el.querySelectorAll('[data-s]'); all[all.length - 1].click();
        s.append(el.querySelector('.dpwrap').cloneNode(true), el.querySelector('.dpout').cloneNode(true));
        s.insertAdjacentHTML('beforeend', '<ol class="stages">' + Datapath.STAGES.map(x => '<li><b>' + x[1] + ':</b> ' + sp.notes[x[0]] + '</li>').join('') + '</ol>'); return;
      }
      s.append(el.cloneNode(true));
    }));
    out.append(s);
  });
  out.querySelectorAll('a[href="#f03-time"]').forEach(a => { a.parentNode.innerHTML = a.parentNode.innerHTML.replace(/ See <a.*$/, ' Lecture 9, slide 3 supports the answer in Step 3. Ask your teacher which method they mark.'); });
  out.querySelectorAll('a').forEach(a => a.replaceWith(...a.childNodes));
  document.body.innerHTML = ''; document.body.append(...out.childNodes);
  document.head.insertAdjacentHTML('beforeend', '<style>' + css + '</style>');
  document.title = 'CSE 3313 Final ' + paper + ' - ' + term + ' (Solution, Single-Cycle Part)';
  return src.length;
}
"""


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    url = (Path(__file__).parent / "dist" / "index.html").resolve().as_uri()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for paper, term in PAPERS.items():
            page = browser.new_page(color_scheme="light")
            page.goto(url)
            page.evaluate("document.documentElement.setAttribute('data-theme','light'); window.PAPER_IDS = id => (/^f03-(\\d{3})/.exec(id) || [])[1]")
            n = page.evaluate(JS, [paper, term, CSS]); assert n >= 3, paper
            page.evaluate("document.fonts.ready.then(() => 1)")
            page.pdf(path=str(out / f"Final {paper} - {term} (Solution, Single-Cycle Part).pdf"), prefer_css_page_size=True, print_background=True, tagged=True)
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
