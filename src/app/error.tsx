'use client';
export default function ErrorPage({reset}:{reset:()=>void}){return <section className="empty-state"><h1>This view could not load.</h1><p>Your source data has not changed. Try loading the view again.</p><button className="button button-primary" onClick={reset}>Try again</button></section>;}
