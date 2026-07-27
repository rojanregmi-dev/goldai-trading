import AgentRichContent from "./AgentRichContent";

const renderInline = (text) => {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);

  return parts.map((part, i) => {
    if (part.startsWith("http://") || part.startsWith("https://")) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-amber-400 hover:text-amber-300 underline break-all"
        >
          {part.length > 48 ? `${part.slice(0, 45)}...` : part}
        </a>
      );
    }

    const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
    return boldParts.map((segment, j) => {
      if (segment.startsWith("**") && segment.endsWith("**")) {
        return (
          <strong key={`${i}-${j}`} className="font-semibold text-white">
            {segment.slice(2, -2)}
          </strong>
        );
      }
      return <span key={`${i}-${j}`}>{segment}</span>;
    });
  });
};

const renderContent = (content) => {
  if (!content) return null;

  const lines = content.split("\n");
  const blocks = [];
  let listItems = [];

  const flushList = () => {
    if (listItems.length) {
      blocks.push(
        <ul key={`list-${blocks.length}`} className="list-disc list-inside space-y-1 my-2 text-gray-300">
          {listItems.map((item, i) => (
            <li key={i} className="text-sm">{renderInline(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed) {
      flushList();
      continue;
    }

    if (trimmed.startsWith("## ")) {
      flushList();
      blocks.push(
        <h4 key={`h-${blocks.length}`} className="text-sm font-bold text-amber-400/90 mt-3 mb-1 first:mt-0">
          {trimmed.slice(3)}
        </h4>
      );
      continue;
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      listItems.push(trimmed.slice(2));
      continue;
    }

    flushList();
    blocks.push(
      <p key={`p-${blocks.length}`} className="text-sm leading-relaxed text-gray-200 my-1">
        {renderInline(trimmed)}
      </p>
    );
  }

  flushList();
  return blocks;
};

export default function AgentMessage({ message }) {
  const isUser = message.role === "user";

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[90%] rounded-2xl px-4 py-3 ${
          isUser
            ? "bg-amber-500/20 text-white"
            : "bg-gray-900 border border-gray-800"
        }`}
      >
        {isUser ? (
          <p className="text-sm whitespace-pre-wrap leading-relaxed">{message.content}</p>
        ) : (
          <div>{renderContent(message.content)}</div>
        )}

        {!isUser && message.richContent && (
          <AgentRichContent richContent={message.richContent} />
        )}

        {!isUser && message.toolsUsed?.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {message.toolsUsed.map((tool) => (
              <span
                key={tool}
                className="text-[10px] bg-gray-800 text-amber-400/80 px-2 py-0.5 rounded-full"
              >
                {tool.replace(/_/g, " ")}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
