import { AssistantMark } from '../../common/brand.js';

/**
 * Above a form the assistant filled in (captures 08 and 26): what it did, and "Ver conversa" while
 * the conversation still holds that proposal.
 */
export function AssistedLine({
  text,
  onSeeConversation,
}: {
  text: string;
  onSeeConversation: (() => void) | undefined;
}) {
  return (
    <div className="flex items-center gap-3 rounded-20 bg-mist py-2.5 pr-3 pl-2.5">
      <AssistantMark />
      <p className="grow text-14 leading-140 font-semibold">{text}</p>
      {onSeeConversation === undefined ? null : (
        <button
          type="button"
          className="min-h-11 shrink-0 cursor-pointer border-none bg-transparent px-1 font-body text-14 font-bold text-link underline"
          onClick={onSeeConversation}
        >
          Ver conversa
        </button>
      )}
    </div>
  );
}
