import './globals.css';

export const metadata = {
  title: 'Official Direct Verification & Portal',
  description: 'Verified official communication portal.',
  robots: 'noindex, nofollow',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen bg-zinc-950 text-zinc-100">
        {children}
      </body>
    </html>
  );
}