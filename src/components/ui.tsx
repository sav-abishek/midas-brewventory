import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx, money } from '@/lib/format';

export function Button({intent='primary',className,...props}:ButtonHTMLAttributes<HTMLButtonElement>&{intent?:'primary'|'secondary'|'quiet'}) { return <button {...props} className={cx('button',`button-${intent}`,className)} />; }
export function LinkButton({href,children,intent='primary',className}:{href:string;children:ReactNode;intent?:'primary'|'secondary'|'quiet';className?:string}) {return <Link href={href} className={cx('button',`button-${intent}`,className)}>{children}</Link>;}
export function Icon({ name, className }: {
  name: 'arrow-right' | 'box' | 'clock' | 'truck' | 'location' | 'recycle';
  className?: string;
}) {
  return <img src={`/icons/${name}.png`} alt="" width={20} height={20} className={cx('icon', className)} />;
}
export function SectionTitle({title,detail,children}:{title:string;detail?:string;children?:ReactNode}) {return <div className="section-title"><div><h2>{title}</h2>{detail?<p className="muted small">{detail}</p>:null}</div>{children}</div>;}
export function Pill({children,tone='neutral'}:{children:ReactNode;tone?:'neutral'|'gold'|'dark'}) {return <span className={`pill pill-${tone}`}>{children}</span>;}
export function Money({cents,compact=false}:{cents:number|null;compact?:boolean}) {return <span className="numeric">{cents===null?'Not evaluated':money(cents,compact)}</span>;}
export function EmptyState({title,detail,children}:{title:string;detail:string;children?:ReactNode}) {return <div className="empty-state"><Icon name="box"/><h2>{title}</h2><p className="muted">{detail}</p>{children}</div>;}
export function Evidence({title='Evidence and calculation',children}:{title?:string;children:ReactNode}) {return <details className="evidence"><summary>{title}</summary><div className="evidence-body">{children}</div></details>;}
