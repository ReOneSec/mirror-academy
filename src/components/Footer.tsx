import Image from 'next/image';
import Link from 'next/link';
import { SITE } from '@/lib/constants';
import { getDict, homePath, type Lang } from '@/lib/i18n';
import DynamicYear from '@/components/DynamicYear';
import { MailIcon, MapPinIcon, PhoneIcon, TelegramIcon, WhatsAppIcon } from '@/components/Icons';

/** `linkBase="/"` on pages other than the homepage, so section links go back to it. */
export default function Footer({ linkBase = '', lang = 'en' }: { linkBase?: string; lang?: Lang }) {
  const d = getDict(lang);
  const n = d.nav;
  const f = d.footer;
  const otherLang: Lang = lang === 'bn' ? 'en' : 'bn';

  const quick = [
    { label: n.courses, href: '#courses' },
    { label: n.register, href: '#registration' },
    { label: n.notices, href: '#notices' },
    { label: n.calendar, href: '#calendar' },
    { label: n.contact, href: '#contact' },
  ];

  return (
    <footer className="foot2">
      <div className="foot2__grid">
        <div className="foot2__brand">
          <div className="foot2__logo">
            <Image src="/brand/logo-round.webp" alt="" width={52} height={52} />
            <div>
              <strong>{SITE.name}</strong>
              <span>{SITE.tagline}</span>
            </div>
          </div>
          <p>{f.about}</p>
          <ul className="foot2__contact">
            <li>
              <MapPinIcon aria-hidden="true" />
              <span>{SITE.address}</span>
            </li>
            <li>
              <PhoneIcon aria-hidden="true" />
              <a href={SITE.phoneTel}>{SITE.phoneDisplay}</a>
            </li>
            <li>
              <MailIcon aria-hidden="true" />
              <a href={SITE.emailMailto}>{SITE.email}</a>
            </li>
          </ul>
          <a className="foot2__cta" href={SITE.mapsListingUrl} target="_blank" rel="noopener noreferrer">
            {f.directions}
          </a>
        </div>

        <nav className="foot2__col" aria-label={f.quick}>
          <h2>{f.quick}</h2>
          <ul>
            {quick.map((l) => (
              <li key={l.href}>
                <a href={`${linkBase}${l.href}`}>{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>

        <nav className="foot2__col" aria-label={f.resources}>
          <h2>{f.resources}</h2>
          <ul>
            <li>
              <a href={`${linkBase}#articles`}>{n.articles}</a>
            </li>
            <li>
              <Link href="/downloads">{f.allDownloads}</Link>
            </li>
            <li>
              <a href={`${linkBase}#faq`}>{n.faq}</a>
            </li>
            <li>
              <a href={`${linkBase}#admission`}>{n.admission}</a>
            </li>
            <li>
              <Link href={homePath(otherLang)} hrefLang={otherLang === 'bn' ? 'bn' : 'en'}>
                {f.otherLang}
              </Link>
            </li>
          </ul>
        </nav>

        <div className="foot2__col">
          <h2>{f.join}</h2>
          <div className="foot2__social">
            <a href={SITE.whatsappChannelUrl} target="_blank" rel="noopener noreferrer">
              <span className="foot2__dot foot2__dot--wa">
                <WhatsAppIcon aria-hidden="true" />
              </span>
              {d.waJoin.footer}
            </a>
            <a href={SITE.whatsappGroupUrl} target="_blank" rel="noopener noreferrer">
              <span className="foot2__dot foot2__dot--wa">
                <WhatsAppIcon aria-hidden="true" />
              </span>
              {d.waJoin.footerGroup}
            </a>
            <a href={SITE.telegramUrl} target="_blank" rel="noopener noreferrer">
              <span className="foot2__dot foot2__dot--tg">
                <TelegramIcon aria-hidden="true" />
              </span>
              {d.waJoin.footerTelegram}
            </a>
          </div>
        </div>
      </div>

      <div className="foot2__bar">
        <p>
          © <DynamicYear /> {f.rights}{' '}
          <Link href="/admin" prefetch={false} className="foot2__admin">
            {d.footer.admin}
          </Link>
        </p>
        <p>
          {f.credit}{' '}
          <a href="https://epplicon.com" target="_blank" rel="noopener noreferrer">
            Epplicon Technologies
          </a>
        </p>
      </div>
    </footer>
  );
}
