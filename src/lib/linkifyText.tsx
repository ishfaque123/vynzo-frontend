import Link from 'next/link';

// Facebook-style comment text: web links are blue and open outside the
// site, @mentions stay as profile links, everything else is plain text.
const TOKEN = /(https?:\/\/[^\s<]+|www\.[^\s<]+|[a-zA-Z0-9][a-zA-Z0-9-]*\.(?:com|net|org|io|online|site|store|pk|co|me|app|xyz)(?:\/[^\s<]*)?|@[a-zA-Z0-9_.]+)/g;

export function renderLinkedText(text: string) {
  const parts = text.split(TOKEN).filter((part) => part !== undefined && part !== '');
  return parts.map((part, i) => {
    if (part.startsWith('@') && part.length > 1) {
      return (
        <Link key={i} href={`/u/${part.slice(1)}`} className="font-semibold text-blue-600">
          {part}
        </Link>
      );
    }
    if (/^(https?:\/\/|www\.)/i.test(part) || /^[a-zA-Z0-9][a-zA-Z0-9-]*\.(com|net|org|io|online|site|store|pk|co|me|app|xyz)(\/|$)/i.test(part)) {
      const trailing = part.match(/[.,!?;:)\]}]+$/)?.[0] ?? '';
      const url = trailing ? part.slice(0, -trailing.length) : part;
      const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      return (
        <span key={i}>
          <a href={href} target="_blank" rel="noopener noreferrer ugc" className="break-all text-blue-600 hover:underline">
            {url}
          </a>
          {trailing}
        </span>
      );
    }
    return <span key={i}>{part}</span>;
  });
}
