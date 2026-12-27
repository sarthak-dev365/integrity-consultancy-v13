'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { ArrowUpRight, Menu,ChevronDown } from 'lucide-react';
import { useRef, useEffect } from 'react';

import { Logo } from './logo';
import {ThemeToggle} from './display-controls';

export function Navigation({site}) {
  const pathname = usePathname();
  const menuRef = useRef(null);
  const desktopRef=useRef(null);

  function isActive(url) {
    return url === '/' ? pathname === '/' : pathname === url || pathname.startsWith(url + '/');
  }
  function closeMenu() {
    if (menuRef.current) menuRef.current.open = false;
    desktopRef.current?.querySelectorAll("details[open]").forEach(el=>{el.open=false;});
  }
  function menus(){return site.header.menus.map((m,i)=><details className="v7-nav-menu" key={i} onToggle={e=>{if(e.currentTarget.open){const parent=e.currentTarget.parentElement;parent.querySelectorAll("details[open]").forEach(el=>{if(el!==e.currentTarget)el.open=false;});}}}><summary>{m.label}<ChevronDown size={14}/></summary><div>{[...m.links,...(m.links.some(l=>l.href==="/register")&&!m.links.some(l=>l.href==="/login")?[{href:"/login",label:site.header.loginLabel}]:[])].map((l,j)=><Link key={j} href={l.href} onClick={closeMenu}>{l.label}<ArrowUpRight size={14}/></Link>)}</div></details>);}
  function links(includeAbout=true) {
    return site.header.links.filter(l=>includeAbout||l.href!=="/about").map(({href:url,label}) => (
      <Link
        href={url}
        key={url}
        aria-current={isActive(url) ? 'page' : undefined}
        className={isActive(url) ? 'active' : undefined}
        onClick={closeMenu}
      >
        {label}
      </Link>
    ));
  }

  useEffect(()=>{
    function closeOutside(e){if(!desktopRef.current?.contains(e.target))desktopRef.current?.querySelectorAll("details[open]").forEach(el=>{el.open=false;});if(!menuRef.current?.contains(e.target)&&menuRef.current)menuRef.current.open=false;}
    function closeEscape(e){if(e.key==='Escape'){const current=document.activeElement?.closest('.mobile-menu[open]')||document.activeElement?.closest('details[open]');if(current){closeMenu();current.querySelector('summary')?.focus();}}}
    document.addEventListener('pointerdown',closeOutside);
    document.addEventListener('keydown',closeEscape);
    return ()=>{document.removeEventListener('pointerdown',closeOutside);document.removeEventListener('keydown',closeEscape);};
  },[]);
  return (
    <header className="header">
      <div className="container nav">
        <Logo brand={site.brand} />
        <nav aria-label="Main navigation" className="desktop-nav" ref={desktopRef} >
          {menus()}
          {links(false)}
        </nav>
        <div className="nav-actions">
          {site.theme.allowThemeSwitch&&<ThemeToggle theme={site.theme}/>}
          {site.header.links.filter(l=>l.href==="/about").map(l=><Link key={l.href} href={l.href} aria-current={isActive(l.href)?"page":undefined} className="login-link">{l.label}</Link>)}
          <Link href="/register" className="btn orange sm">
            {site.header.registerLabel} <ArrowUpRight size={17} />
          </Link>
          <Link href="/hire-faculty" className="btn ic-hire sm">{site.header.hiringLabel}</Link>
        </div>
        {site.theme.allowThemeSwitch&&<div className="mobile-theme"><ThemeToggle theme={site.theme}/></div>}
        <details className="mobile-menu" ref={menuRef}>
          <summary aria-label="Open navigation menu">
            <Menu size={26} />
          </summary>
          <nav aria-label="Mobile navigation">
            {menus()}
            {links()}
            <Link href="/login" onClick={closeMenu}>
              {site.header.loginLabel}
            </Link>
            <Link href="/register" onClick={closeMenu} className="btn orange">
              {site.header.registerLabel}
            </Link>
            <Link href="/hire-faculty" onClick={closeMenu} className="btn ic-hire">{site.header.hiringLabel}</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
