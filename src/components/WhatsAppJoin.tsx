import { SITE } from '@/lib/constants';
import { WhatsAppIcon, TelegramIcon } from '@/components/Icons';
import { getDict, type Lang } from '@/lib/i18n';

/** Join buttons: WhatsApp channel, WhatsApp group, Telegram. */
export function WhatsAppJoinLinks({ lang = 'en' }: { lang?: Lang }) {
  const w = getDict(lang).waJoin;
  return (
    <div className="links">
      <a className="btn btn--primary wa-btn" href={SITE.whatsappChannelUrl} target="_blank" rel="noopener noreferrer">
        <WhatsAppIcon className="h-5 w-5" aria-hidden="true" />
        {w.channel}
      </a>
      <a className="btn wa-btn" href={SITE.whatsappGroupUrl} target="_blank" rel="noopener noreferrer">
        <WhatsAppIcon className="h-5 w-5" aria-hidden="true" />
        {w.group}
      </a>
      <a className="btn wa-btn" href={SITE.telegramUrl} target="_blank" rel="noopener noreferrer">
        <TelegramIcon className="h-5 w-5" aria-hidden="true" />
        {w.telegram}
      </a>
    </div>
  );
}

/** Homepage band asking visitors to follow the WhatsApp channel and join the group. */
export default function WhatsAppJoin({ lang = 'en' }: { lang?: Lang }) {
  const w = getDict(lang).waJoin;
  return (
    <aside id="whatsapp" className="callout wa-join" aria-labelledby="wa-join-heading">
      <p className="callout__head">{w.eyebrow}</p>
      <h2 id="wa-join-heading" className="wa-join__title">{w.heading}</h2>
      <p className="sub">{w.lead}</p>
      <WhatsAppJoinLinks lang={lang} />
    </aside>
  );
}
