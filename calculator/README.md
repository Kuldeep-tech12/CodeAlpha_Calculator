# ApexCalc Pro — Smart Real-Time Calculator 🧮
**Developed by (Kuldeep)**

An interactive, responsive, high-precision web calculator built with vanilla **HTML5**, **CSS3 (Glassmorphism & CSS Variables)**, and modern **JavaScript (ES6+)**.

---

## ✨ Features & Capabilities

### 1. ➕ Complete Arithmetic Operations
- **Core Operations**: Addition (`+`), Subtraction (`−`), Multiplication (`×`), Division (`÷`).
- **Order of Operations**: Standard mathematical operator precedence (BODMAS / PEMDAS).
- **Extended Functions**:
  - Percentage & Modulo (`%`)
  - Parentheses `( )` with automatic balancing
  - Sign toggle (`±`) for positive/negative numbers
  - Exponentiation / Power (`xʸ` or `^`)
  - Square (`x²`) and Square Root (`√x`)
  - Reciprocal (`1/x`) and Absolute value (`|x|`)
  - Mathematical constants: Pi (`π`) and Euler's number (`e`)
  - Last answer recall (`Ans`)

### 2. ⚡ Real-Time Result Preview
- **Live Preview Badge**: As you type expressions (e.g. `15 × 4 + 20`), a live preview pill immediately displays `= 80` in real time before pressing `=`.
- **Display Screen**:
  - Upper expression row displays current formula and live preview.
  - Primary result screen with large typography and dynamic font scaling (`font-lg`, `font-md`, `font-sm`) to prevent clipping.

### 3. 🛡️ Robust Safe Calculation Engine (Zero `eval()`)
- Powered by a custom **Tokenizer** and **Shunting-Yard Algorithm** with Reverse Polish Notation (RPN) evaluation.
- **Security**: No dangerous `eval()` or `new Function()` execution.
- **Float Glitch Prevention**: Cleans standard IEEE 754 floating-point inaccuracies (e.g., `0.1 + 0.2` cleanly resolves to `0.3`).
- **Error Protection**: Gracefully intercepts and displays `"Cannot divide by zero"` and syntax edge cases.

### 4. ⌨️ Full Keyboard Navigation & Visual Feedback
- Seamless typing using physical number keys, numpad, and operators.
- **Real-Time Keypress Animation**: Pressing a physical key triggers a tactile glow and press animation on the corresponding UI button.

| Key | Action |
| :--- | :--- |
| `0` – `9` | Input digits |
| `+`, `-`, `*`, `/` | Arithmetic operations (`+`, `−`, `×`, `÷`) |
| `Enter` or `=` | Calculate result |
| `Backspace` | Delete last character |
| `Escape` or `c` / `C` | All Clear (`AC`) |
| `.` or `,` | Decimal point |
| `%` | Percentage |
| `(` and `)` | Parentheses |
| `^` | Exponentiation (Power) |
| `Ctrl + C` | Copy current result |
| `Ctrl + H` | Toggle calculation history drawer |

### 5. 🎨 4 Dynamic UI Themes & Glassmorphism
- **🌙 Obsidian Dark (Default)**: Deep midnight obsidian with electric violet and cyan accents.
- **☀️ Frosted Light**: Crisp, clean ceramic surface with vivid indigo highlights.
- **⚡ Cyberpunk Neon**: High-contrast dark neon with electric cyan, magenta, and amber glow.
- **🌆 Retro Synthwave**: 80s dusk sunset palette with fluorescent pink and gold gradients.
- Themes seamlessly persist across reloads via `localStorage`.

### 6. 📜 Calculation History Drawer
- Logs recent equations with timestamps and results.
- **Interactive Recall**: Click any history item to paste its result or expression directly back into the calculator.
- Dedicated "Clear History" option.
- Automatically saved in browser `localStorage`.

### 7. 🔊 Web Audio API Tactile Sound Feedback
- Synthesizes realistic mechanical micro-clicks on each keypress using offline `AudioContext` frequency sweeps.
- Includes a one-click mute/unmute toggle (`🔊` / `🔇`).

### 8. 📋 One-Click Copy & Toast Notifications
- Click the **Copy** button on the display screen or press `Ctrl + C` to copy the result to clipboard.
- Sleek floating toast animation confirms copy success.

---

## 📁 Project Structure

```
├── index.html       # Semantic HTML5 layout, accessible ARIA roles, modals & SVG icons
├── style.css        # CSS custom properties, responsive glassmorphism, 4 themes & animations
├── script.js        # Safe Shunting-Yard math engine, keyboard handlers, Web Audio & history
└── README.md        # Comprehensive documentation & attribution
```

---

## 🚀 How to Run

### Method 1: Direct Browser Launch
Simply double-click `index.html` or open it with Google Chrome, Microsoft Edge, or Firefox.

### Method 2: Local HTTP Server
```powershell
# Navigate to the project directory:
cd "c:\Users\LENOVO\Desktop\web"

# Start Python's built-in web server:
python -m http.server 8080

# Open in your browser:
# http://localhost:8080
```

---

## 👨‍💻 Developer Attribution
- **Developer**: **(Kuldeep)**
- **Task**: Build a Calculator
