# Carepoint Repository Infographic (LaTeX / Overleaf)

This folder contains a single-page vertical scrolling architecture infographic summarizing the entire Carepoint repository (`frontend/`, `backend/`, `docker/`, `deployment/`, `terraform/`, `ansible/`, `k8s/`, and `docs/`).

## Files
- [`carepoint-infographic.tex`](carepoint-infographic.tex) — Self-contained vertical scrolling infographic (`24cm x 48cm`) designed with Carepoint's 3-color palette (`#0D3C43`, `#3FD0A5`, `#F6F8F7` + alert red `#B3261E` reserved strictly for closed ports), generous negative space, 3 Overleaf-native fonts (`helvet`, `mathpazo`, `courier`), a 4-stage cloud story flow, and visual repository/HPA bar charts.

## Using in Overleaf
1. Create a **Blank Project** in Overleaf (or paste the contents of `carepoint-infographic.tex` directly into `main.tex`).
2. Keep the compiler set to **`pdfLaTeX`** (the default in Overleaf — only standard TeX Live packages `geometry`, `xcolor`, `tikz`, `tcolorbox`, `helvet`, `mathpazo`, `courier`, and `amssymb` are used).
3. Click **Recompile** and download the single-page vertical infographic PDF (`24cm x 48cm`).

## Local CLI Build (Optional)
If compiling locally with TeX Live or MiKTeX installed:

```bash
cd infograph
pdflatex carepoint-infographic.tex
```
