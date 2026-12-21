import Link from 'next/link';
export default function NotFound(){return <section className="empty-state"><h1>That view is unavailable.</h1><p>Open the inventory overview to continue.</p><Link className="button button-primary" href="/">Back to overview</Link></section>;}
