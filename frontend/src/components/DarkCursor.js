import { useEffect } from 'react';

// DarkCursor: when mounted, adds `dark-cursor` class to <body> so that
// the dark SVG cursor is used site-wide (or you can wrap a container with this class).
// Usage: include <DarkCursor /> at top of a page component to enable the dark cursor there.
const DarkCursor = () => {
  useEffect(() => {
    document.body.classList.add('dark-cursor');
    return () => {
      document.body.classList.remove('dark-cursor');
    };
  }, []);

  return null;
};

export default DarkCursor;
