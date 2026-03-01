# MathMotion Studio

> *"An equation for me has no meaning unless it expresses a thought of God."*
> — Srinivasa Ramanujan

**MathMotion Studio** is a beautiful, zero-dependency animated mathematical function visualizer built with pure HTML, CSS, and JavaScript.

---

## ✨ Features

- 🎬 **Cinematic draw animation** — curves animate as if being drawn live with neon glow
- 🧮 **50+ preset functions** across 7 categories (Polynomial, Trig, Hyperbolic, Inverse Trig, Roots, Exp/Log, Special)
- ✍️ **Custom equation input** — type any math expression with natural syntax (`sin(x)`, `x^3`, `sqrt(abs(x))`)
- 🎨 **6 neon colors** with animated glow rendering (3-pass: bloom → medium glow → core line)
- ⚡ **Adjustable speed, X range, line thickness**
- 📊 **Live stats** — min/max Y, sample count, domain
- 🌌 **Ambient star field** background
- 📱 **Fully responsive** — works on mobile and desktop

---

## 🗂 File Structure

```
mathmotion/
├── index.html   # Semantic HTML structure
├── style.css    # Premium dark observatory theme
├── app.js       # Math engine + canvas renderer
└── README.md
```

---

## 🧠 Supported Math Syntax

| Input | Meaning |
|---|---|
| `x^2` or `x*x` | x² |
| `sin(x)`, `cos(x)`, `tan(x)` | Trig functions |
| `asin(x)`, `acos(x)`, `atan(x)` | Inverse trig |
| `sinh(x)`, `cosh(x)`, `tanh(x)` | Hyperbolic |
| `sqrt(x)`, `cbrt(x)`, `abs(x)` | Root and absolute |
| `log(x)`, `log10(x)` | Logarithms |
| `exp(x)` | eˣ |
| `floor(x)`, `ceil(x)` | Step functions |
| `max(0, x)` | ReLU and more |
| `pi`, `e` | Constants |
| `2x`, `2(x+1)` | Implicit multiplication |

---

## 🚀 Usage

No build step. No dependencies. Just open `index.html` in any modern browser.

```bash
git clone https://github.com/YOUR_USERNAME/mathmotion-studio.git
cd mathmotion-studio
open index.html   # macOS
# or: xdg-open index.html   (Linux)
# or: start index.html      (Windows)
```

---

## 🛠 Tech Stack

- Vanilla HTML5 / CSS3 / JavaScript (ES2020)
- Canvas 2D API for rendering
- CSS custom properties + animations
- Google Fonts: Cormorant Garamond, Outfit, JetBrains Mono

---

*Built with precision & passion.*
