---
layout: section
title: Markdown Renderer Test Suite
author: Test Suite
version: 1.0
tags: [markdown, commonmark, gfm, testing]
---

This is a Markdown test suite. I originally used this test suite for developing the look of my blog. You can download this on GitHub.

# Heading 1 (ATX Style)
## Heading 2
### Heading 3
#### Heading 4
##### Heading 5
###### Heading 6

Heading 1 (Setext Style)
========================

Heading 2 (Setext Style)
------------------------

---

## 1. Paragraphs, Line Breaks & Typography

This is a standard paragraph with normal text. Multiple sentences flow together naturally.

This line ends with two trailing spaces to force a hard line break.  
This line should appear directly below the previous one without a paragraph gap.

This line ends with a backslash to test CommonMark hard breaks.\
This line should also be directly below without a paragraph gap.

* **Bold** using asterisks: `**bold**`
* **Bold** using underscores: `__bold__`
* *Italic* using asterisks: `*italic*`
* *Italic* using underscores: `_italic_`
* ***Bold and italic*** combined: `***both***` and `___both___`
* ~~Strikethrough~~ (GFM): `~~strikethrough~~`
* `Inline code` with single backticks
* ``Inline code containing a ` single backtick``
* Escaped characters: \*not italic\*, \# not a heading, \[not a link\], \\ backslash
* HTML entities: &copy; &mdash; &ndash; &amp; &lt; &gt; &hearts;
* Subscript and Superscript (HTML fallback): H<sub>2</sub>O and E = mc<sup>2</sup>
* Keyboard keys (HTML fallback): Press <kbd>Ctrl</kbd> + <kbd>C</kbd> to copy.
* Highlighted text (Extended/HTML): <mark>Highlighted text</mark> and ==extended highlight==

### Intra-word Emphasis Edge Cases
* foo*bar*baz (should emphasize *bar*)
* foo_bar_baz (should NOT emphasize _bar_ in CommonMark/GFM)
* **G**itHub **F**lavored **M**arkdown

---

## 2. Blockquotes

> This is a single-line blockquote.

> This is a multi-paragraph blockquote.
>
> It continues across a blank line with a `>` prefix.
>
> > This is a nested blockquote inside the first one.
> > > And a third level of nesting.
>
> ### Blockquote with other elements
> * List item inside a blockquote
> * **Bold text** inside a blockquote
> ```js
> const insideQuote = true;
> ```

---

## 3. Lists

### Unordered Lists
* Item 1 (asterisk)
  * Nested item 1.1 (2 spaces)
    * Deeply nested item 1.1.1 (4 spaces)
- Item 2 (hyphen)
+ Item 3 (plus)

### Ordered Lists
1. First item
2. Second item
   1. Sub-item 2.1
   2. Sub-item 2.2
3. Third item

### Non-1 Starting Number & Lazy Numbering
5. Starts at number 5
1. Uses `1.` in raw text, should render as `6.`
1. Uses `1.` in raw text, should render as `7.`

### Loose vs. Tight Lists & Multi-Paragraph Items
1. First item with multiple paragraphs.

   This second paragraph belongs to item 1 (indented 3 spaces).

   > A blockquote inside a list item.

   ```python
   def list_code():
       return "Code block inside a list item"
   ```

2. Second item after loose spacing.

### Task Lists (GFM)
- [x] Completed task
- [ ] Incomplete task
  - [x] Nested completed subtask
  - [ ] Nested incomplete subtask
- [ ] Task with **bold**, *italic*, and [a link](https://example.com)

---

## 4. Code Blocks

### Indented Code Block (4 spaces)

    // Indented code block
    function greet(name) {
        return "Hello, " + name;
    }

### Fenced Code Blocks with Syntax Highlighting

```javascript
// JavaScript example
const fetchData = async (url) => {
  try {
    const response = await fetch(url);
    return await response.json();
  } catch (err) {
    console.error('Error:', err);
  }
};
```

```python
# Python example
def fibonacci(n: int) -> list[int]:
    seq = [0, 1]
    while len(seq) < n:
        seq.append(seq[-1] + seq[-2])
    return seq[:n]
```

```diff
- const oldVar = "removed";
+ const newVar = "added";
  const unchanged = "same";
```

````markdown
```
Fenced code block containing triple backticks inside four backticks!
```
````

---

## 5. Links & Images

### Links
* Inline link: [CommonMark Specification](https://commonmark.org)
* Inline link with title: [GitHub Flavored Markdown](https://github.com "GFM Spec")
* Autolink (angle brackets): <https://example.com>
* Email autolink: <test@example.com>
* Bare URL autolink (GFM): https://example.org
* Reference-style link: [Reference Link][ref-1]
* Collapsed reference link: [Collapsed Reference][]
* Shortcut reference link: [Shortcut Reference]

[ref-1]: https://example.com "Optional Title"
[Collapsed Reference]: https://example.com
[Shortcut Reference]: https://example.com

### Images
* Standard inline image: ![Pixelated ocean waves]({{ '/assets/ocean-poster.webp' | relative_url }} "Image Title")
* Reference-style image: ![Alt Text][img-ref]
* Linked image: [![Clickable Image]({{ '/assets/ocean-poster.webp' | relative_url }})](https://example.com)

[img-ref]: {{ '/assets/ocean-poster.webp' | relative_url }} "Reference Image"

---

## 6. Tables (GFM)

| Left-Aligned | Center-Aligned | Right-Aligned | Default |
| :--- | :---: | ---: | --- |
| Row 1, Col 1 | Centered | $100.00 | Standard |
| **Bold cell** | *Italic cell* | `Code cell` | [Link](https://example.com) |
| Escaped pipe: `a \| b` | Unicode: 🚀 ✨ | 123,456 | Trailing cells omitted -> |

---

## 7. Horizontal Rules

Three hyphens:
---

Three asterisks:
***

Three underscores with spaces:
_ _ _

---

## 8. Footnotes (Extended Markdown)

Here is a sentence with a simple footnote[^1], and another with a named, multi-paragraph footnote[^named-note].

[^1]: This is the first footnote definition.
[^named-note]: This is a named footnote.

    It has a second paragraph indented by four spaces.

---

## 9. Definition Lists (Extended Markdown / PHP Markdown Extra)

Term 1
: Definition 1 for Term 1.

Term 2
: Definition 2a for Term 2.
: Definition 2b for Term 2.

---

## 10. Math / LaTeX (KaTeX / MathJax Extension)

Inline math: $E = mc^2$ and $\sum_{i=1}^n i = \frac{n(n+1)}{2}$.

Block math:

$$
f(x) = \int_{-\infty}^{\infty} \hat{f}(\xi)\,e^{2 \pi i \xi x} \,d\xi
$$

---

## 11. GitHub Alerts / Admonitions

> [!NOTE]
> Useful information that users should know, even when skimming content.

> [!TIP]
> Helpful advice for doing things better or more easily.

> [!IMPORTANT]
> Key information users need to know to achieve their goal.

> [!WARNING]
> Urgent info that needs immediate user attention to avoid problems.

> [!CAUTION]
> Advises about risks or negative outcomes of certain actions.

---

## 12. Raw HTML & Security (XSS) Edge Cases

<details>
<summary markdown="span">Click to expand collapsible HTML details</summary>

Inside a `<details>` block:
* Markdown **formatting** inside HTML blocks (requires blank lines around content in CommonMark).
* `Inline code` test.

</details>

<div align="center">
  <p>Centered HTML paragraph</p>
</div>

### Sanitization / XSS Vectors (Should be escaped or stripped by safe renderers)
* Script tag: <script>alert('XSS')</script>
* Image onerror: <img src="invalid" onerror="alert('XSS')">
* Malicious link: [Click me](javascript:alert('XSS'))
* Data URI link: [Data link](data:text/html;base64,PHNjcmlwdD5hbGVydCgnWFNTJyk8L3NjcmlwdD4=)

---

## 13. Mermaid

~~~mermaid
flowchart LR
    A[Markdown] --> B[Jekyll]
    B --> C[Rendered page]
~~~
