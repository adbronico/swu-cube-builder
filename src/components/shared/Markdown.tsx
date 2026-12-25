import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

// The notes may come from someone else. HTML in them is shown as text, and links that would run code are dropped.
const components: Components = {
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
};

/** Shows Markdown, including tables. Pictures are left out, because they could tell another site who reads the notes. */
export default function Markdown({ text }: { text: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['img']} components={components}>
      {text}
    </ReactMarkdown>
  );
}
