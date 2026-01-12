"use client";

import { Inter } from "next/font/google";
import "./globals.css";
import { usePathname } from "next/navigation";

const inter = Inter({ subsets: ["latin"] });

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const isMiniApp = pathname?.startsWith('/miniapp') || pathname?.startsWith('/access-denied') || pathname?.startsWith('/miniapp/open-in-telegram');

  return (
    <html lang="en">
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var stored = localStorage.getItem('bp_theme');
                  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                  var theme = stored || (prefersDark ? 'dark' : 'light');
                  if (theme === 'dark') document.documentElement.classList.add('dark');
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className={inter.className}>
        {children}
        {!isMiniApp && (
          <script
            dangerouslySetInnerHTML={{
              __html: `
                (function() {
                  var btns = document.querySelectorAll('#bp-theme-toggle');
                  btns.forEach(function(btn){
                    btn.addEventListener('click', function() {
                      var html = document.documentElement;
                      var isDark = html.classList.toggle('dark');
                      try {
                        localStorage.setItem('bp_theme', isDark ? 'dark' : 'light');
                      } catch (e) {}
                    });
                  })
                  var openBtn = document.getElementById('bp-mobile-menu');
                  var closeBtn = document.getElementById('bp-mobile-close');
                  var drawer = document.getElementById('bp-mobile-drawer');
                  var backdrop = document.getElementById('bp-mobile-backdrop');
                  function openDrawer(){
                    if(drawer) {
                      drawer.classList.remove('-translate-x-full');
                      drawer.classList.add('translate-x-0');
                    }
                    if(backdrop) backdrop.classList.remove('hidden');
                  }
                  function closeDrawer(){
                    if(drawer) {
                      drawer.classList.add('-translate-x-full');
                      drawer.classList.remove('translate-x-0');
                    }
                    if(backdrop) backdrop.classList.add('hidden');
                  }
                  if (openBtn) openBtn.addEventListener('click', openDrawer);
                  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
                  if (backdrop) backdrop.addEventListener('click', closeDrawer);
                  
                  var toastRoot = document.querySelector('.bp-toast');
                  if (!toastRoot) {
                    toastRoot = document.createElement('div');
                    toastRoot.className = 'bp-toast';
                    document.body.appendChild(toastRoot);
                  }
                  window.bpToast = {
                    show: function(message, type) {
                      try {
                        var el = document.createElement('div');
                        el.className = 'bp-toast-item ' + (type || 'info');
                        el.innerHTML = '<span>' + String(message || '') + '</span>';
                        toastRoot.appendChild(el);
                        setTimeout(function(){ el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; }, 2800);
                        setTimeout(function(){ if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
                      } catch (e) {}
                    }
                  }
                })();
              `,
            }}
          />
        )}
      </body>
    </html>
  );
}
