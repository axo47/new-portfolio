import { useState, type ReactNode } from "react";
import { links, ui } from "@/data/content";
import { useLang } from "@/hooks/useLang";

/**
 * The two pages of the open correspondence spread. Plain HTML, used both on the 3D book and on the static fallback:
 * every link is a real link, in the DOM from the first paint.
 *  - left page: the four ways to reach me, set as a typographic index
 *  - right page: contact.tex, the LaTeX source, highlighted (commands in oxblood, braces muted), with its
 *    bibliography, the Halmos quotation and the QED mark
 * Sizes are in em so that the whole spread scales with the font-size set on its container.
 */

const Cmd = ({ children }: { children: string }) => <span className="text-primary">{children}</span>;
const Br = ({ children }: { children: string }) => <span className="text-muted-foreground">{children}</span>;
const Note = ({ children }: { children: ReactNode }) => <span className="italic text-muted-foreground">{children}</span>;
const A = ({ href, children, external, download }: { href: string; children: ReactNode; external?: boolean; download?: boolean }) => (
  <a
    href={href}
    target={external ? "_blank" : undefined}
    rel={external ? "noopener noreferrer" : undefined}
    download={download ? true : undefined}
    className="text-foreground underline decoration-primary/40 decoration-1 underline-offset-4 transition-colors hover:text-primary hover:decoration-primary"
  >
    {children}
  </a>
);

const useCopy = () => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(links.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable: the mailto link still works */
    }
  };
  return { copied, copy };
};

const Row = ({ label, href, external, download, small, note, children }: { label: string; href: string; external?: boolean; download?: boolean; small?: boolean; note?: string; children: ReactNode }) => (
  <li className="border-t border-border">
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      download={download ? true : undefined}
      className="group grid grid-cols-[5.6em_minmax(0,1fr)_auto] items-baseline gap-x-[0.9em] py-[1.15em] text-foreground transition-colors hover:text-primary"
    >
      <span className="font-mono-math text-[0.62em] uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
      <span className="min-w-0">
        <span className={`font-academic break-words leading-[1.12] underline decoration-primary/35 decoration-1 underline-offset-[0.22em] transition-colors group-hover:decoration-primary ${small ? "text-[1.2em]" : "text-[1.55em]"}`}>{children}</span>
        {note && <span className="font-mono-math mt-[0.45em] block text-[0.56em] text-muted-foreground">{note}</span>}
      </span>
      <span aria-hidden="true" className="text-[1.3em] leading-none text-primary transition-transform duration-300 group-hover:translate-x-[0.2em]">↗</span>
    </a>
  </li>
);

export const LeftPage = () => {
  const { t, lang } = useLang();
  const { copied, copy } = useCopy();
  const cvFile = links.cv[lang].split("/").pop() ?? "CV.pdf";
  return (
    <article className="flex h-full flex-col px-[9%] pb-[7%] pt-[8%] text-foreground" aria-labelledby="contact-title">
      <p className="font-mono-math text-[0.66em] tracking-[0.14em] text-primary">{t(ui.contact.label)}</p>
      <h2 id="contact-title" className="mt-[0.7em] text-[2.6em] font-normal md:text-[3.6em] leading-[0.95]" style={{ fontFamily: "'Libre Caslon Condensed', 'EB Garamond Variable', serif" }}>
        {t(ui.contact.correspondence)}
      </h2>
      <p className="font-academic mt-[0.9em] text-[1.12em] italic leading-snug text-muted-foreground">
        Kevin Ezzedine
        <span className="block">{t(ui.contact.affiliation)}</span>
      </p>

      <ul className="my-auto border-b border-border py-0">
        <Row label={t(ui.contact.email)} href={`mailto:${links.email}`} small>
          {links.email}
        </Row>
        <Row label="LinkedIn" href={links.linkedin} external>
          linkedin.com/in/kevin-ezzedine
        </Row>
        <Row label="GitHub" href={links.github} external>
          github.com/Axo47
        </Row>
        <Row label="CV" href={links.cv[lang]} download note={cvFile}>
          Curriculum vitae
        </Row>
      </ul>

      <button
        type="button"
        onClick={copy}
        className="font-mono-math mt-[1.1em] w-fit cursor-pointer border-none bg-transparent p-0 text-[0.68em] tracking-[0.06em] text-muted-foreground transition-colors hover:text-primary"
      >
        {copied ? t(ui.contact.copied) : t(ui.contact.copy)}
      </button>

      <span className="ml-auto mt-[1.4em] block h-[0.8em] w-[0.8em] bg-primary" aria-hidden="true" />
    </article>
  );
};

export const RightPage = ({ reveal = true }: { reveal?: boolean }) => {
  const { t, lang } = useLang();
  const { copied, copy } = useCopy();
  const cvFile = links.cv[lang].split("/").pop() ?? "CV.pdf";
  const quote = t(ui.contact.quote).replace(/[«»"]/g, "").trim();

  // one entry per source line; null is an empty line
  const lines: (ReactNode | null)[] = [
    <Note key="c">% {t({ fr: "Correspondance", en: "Correspondence" })}</Note>,
    <><Cmd>\author</Cmd><Br>{"{"}</Br>Kevin Ezzedine<Br>{"}"}</Br></>,
    <><Cmd>\affil</Cmd><Br>{"{"}</Br>Polytechnique Montréal <Cmd>\and</Cmd> Université de Montréal<Br>{"}"}</Br></>,
    <>
      <Cmd>\email</Cmd><Br>{"{"}</Br>
      <A href={`mailto:${links.email}`}>{links.email}</A>
      <Br>{"}"}</Br>{" "}
      <button type="button" onClick={copy} className="cursor-pointer border-none bg-transparent p-0 italic text-muted-foreground transition-colors hover:text-primary">
        % {copied ? t(ui.contact.copied) : t({ fr: "copier", en: "copy" })}
      </button>
    </>,
    null,
    <><Cmd>\begin</Cmd><Br>{"{"}</Br>thebibliography<Br>{"}{"}</Br>9<Br>{"}"}</Br></>,
    <>
      {"  "}<Cmd>\bibitem</Cmd><Br>{"{"}</Br>linkedin<Br>{"}"}</Br> LinkedIn. <Cmd>\url</Cmd><Br>{"{"}</Br>
      <A href={links.linkedin} external>linkedin.com/in/kevin-ezzedine</A><Br>{"}"}</Br>
    </>,
    <>
      {"  "}<Cmd>\bibitem</Cmd><Br>{"{"}</Br>github<Br>{"}"}</Br> GitHub. <Cmd>\url</Cmd><Br>{"{"}</Br>
      <A href={links.github} external>github.com/Axo47</A><Br>{"}"}</Br>
    </>,
    <>
      {"  "}<Cmd>\bibitem</Cmd><Br>{"{"}</Br>cv<Br>{"}"}</Br> {t({ fr: "Curriculum vitae (français)", en: "Curriculum vitae (English)" })}. <Cmd>\href</Cmd><Br>{"{"}</Br>
      <A href={links.cv[lang]} download>{cvFile}</A><Br>{"}{"}</Br>PDF<Br>{"}"}</Br>
    </>,
    <><Cmd>\end</Cmd><Br>{"{"}</Br>thebibliography<Br>{"}"}</Br></>,
    null,
    <><Cmd>\begin</Cmd><Br>{"{"}</Br>quote<Br>{"}"}</Br></>,
    <>{"  "}<span className="italic text-muted-foreground">{quote}</span></>,
    <>{"  "}<Note>{ui.contact.author}</Note></>,
    <><Cmd>\end</Cmd><Br>{"{"}</Br>quote<Br>{"}"}</Br></>,
    <><Cmd>\qed</Cmd> <Note>% ∎</Note></>,
  ];

  return (
    <div className="flex h-full flex-col px-[7%] pb-[7%] pt-[8%]">
      <div className="font-mono-math flex items-center justify-between border-b border-border pb-[0.6em] text-[0.66em] tracking-[0.06em] text-muted-foreground">
        <span>contact.tex</span>
        <span>LaTeX</span>
      </div>
      <ol className="font-mono-math pt-[1.1em] text-[0.84em] leading-[2.05]" aria-label="contact.tex">
        {lines.map((ln, i) => (
          <li
            key={i}
            className="flex gap-[1.1em] transition-[opacity,transform] duration-500 ease-out"
            style={{ opacity: reveal ? 1 : 0, transform: reveal ? "none" : "translateY(0.4em)", transitionDelay: reveal ? `${i * 55}ms` : "0ms" }}
          >
            <span className="w-[1.4em] shrink-0 select-none text-right text-muted-foreground/60" aria-hidden="true">{i + 1}</span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap break-words pl-[2ch] [text-indent:-2ch]">{ln ?? " "}</span>
          </li>
        ))}
      </ol>
    </div>
  );
};
