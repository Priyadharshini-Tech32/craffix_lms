import React, { useState } from 'react';

function renderInline(text) {
  if (!text) return null;
  const pattern = /(`[^`\n]+`|\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={key++} className="content-inline-code">
          {token.slice(1, -1)}
        </code>
      );
    } else if ((token.startsWith('**') && token.endsWith('**')) || (token.startsWith('__') && token.endsWith('__'))) {
      parts.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else if ((token.startsWith('*') && token.endsWith('*')) || (token.startsWith('_') && token.endsWith('_'))) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(token);
      if (linkMatch) {
        parts.push(
          <a key={key++} href={linkMatch[2]} target="_blank" rel="noopener noreferrer" className="link">
            {linkMatch[1]} ↗
          </a>
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const clean = code.replace(/^\n+|\n+$/g, '');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(clean).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      });
    }
  };

  return (
    <div className="content-code-wrapper">
      <div className="content-code-header">
        <span>{lang || 'code'}</span>
        <button type="button" className="content-copy-btn" onClick={handleCopy}>
          {copied ? 'Copied!' : 'Copy Code'}
        </button>
      </div>
      <pre className="content-code-pre">
        <code>{code.replace(/^\n+|\n+$/g, '')}</code>
      </pre>
    </div>
  );
}

export function LessonContentRenderer({ text }) {
  if (!text) return null;

  const blocks = [];
  const codeRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIdx = 0;
  let match;

  while ((match = codeRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      blocks.push({ type: 'text', value: text.slice(lastIdx, match.index) });
    }
    blocks.push({ type: 'code', lang: match[1], value: match[2] });
    lastIdx = codeRegex.lastIndex;
  }
  if (lastIdx < text.length) {
    blocks.push({ type: 'text', value: text.slice(lastIdx) });
  }

  const renderTextBlock = (raw, blockKey) => {
    const lines = raw.split('\n');
    const elements = [];
    let i = 0;
    let elKey = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      if (/^(?:---|\*\*\*|___)\s*$/.test(trimmed)) {
        elements.push(<hr key={`${blockKey}-${elKey++}`} style={{ border: 'none', borderTop: '1px solid var(--line)', margin: '1.5em 0' }} />);
        i++;
      } else if (trimmed.startsWith('#### ')) {
        elements.push(<h4 key={`${blockKey}-${elKey++}`}>{renderInline(trimmed.slice(5))}</h4>);
        i++;
      } else if (trimmed.startsWith('### ')) {
        elements.push(<h3 key={`${blockKey}-${elKey++}`}>{renderInline(trimmed.slice(4))}</h3>);
        i++;
      } else if (trimmed.startsWith('## ')) {
        elements.push(<h2 key={`${blockKey}-${elKey++}`}>{renderInline(trimmed.slice(3))}</h2>);
        i++;
      } else if (trimmed.startsWith('# ')) {
        elements.push(<h1 key={`${blockKey}-${elKey++}`}>{renderInline(trimmed.slice(2))}</h1>);
        i++;
      } else if (trimmed.startsWith('> ')) {
        elements.push(<blockquote key={`${blockKey}-${elKey++}`}>{renderInline(trimmed.slice(2))}</blockquote>);
        i++;
      } else if (/^[\t ]*[-*] /.test(line)) {
        const items = [];
        while (i < lines.length && /^[\t ]*[-*] /.test(lines[i])) {
          items.push(<li key={items.length}>{renderInline(lines[i].replace(/^[\t ]*[-*] /, ''))}</li>);
          i++;
        }
        elements.push(<ul key={`${blockKey}-${elKey++}`}>{items}</ul>);
      } else if (/^[\t ]*\d+\. /.test(line)) {
        const items = [];
        while (i < lines.length && /^[\t ]*\d+\. /.test(lines[i])) {
          items.push(<li key={items.length}>{renderInline(lines[i].replace(/^[\t ]*\d+\. /, ''))}</li>);
          i++;
        }
        elements.push(<ol key={`${blockKey}-${elKey++}`}>{items}</ol>);
      } else {
        const paraLines = [];
        while (
          i < lines.length &&
          lines[i].trim() &&
          !/^(#{1,4} |> |[-*] |\d+\. |---|___|\*\*\*)/.test(lines[i].trim())
        ) {
          paraLines.push(lines[i]);
          i++;
        }
        elements.push(
          <p key={`${blockKey}-${elKey++}`}>
            {paraLines.map((pl, idx) => (
              <React.Fragment key={idx}>
                {renderInline(pl)}
                {idx < paraLines.length - 1 && <br />}
              </React.Fragment>
            ))}
          </p>
        );
      }
    }
    return elements;
  };

  return (
    <div className="content-reading-article">
      {blocks.map((b, idx) =>
        b.type === 'code' ? (
          <CodeBlock key={idx} lang={b.lang} code={b.value} />
        ) : (
          <React.Fragment key={idx}>{renderTextBlock(b.value, idx)}</React.Fragment>
        )
      )}
    </div>
  );
}
