import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

/** HTML inside the markdown is left out, so a pasted note can't run scripts. */
export const Markdown = ({ text }: { text: string }) => <div className="prose"><ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown></div>
