'use client';

import { forwardRef, useEffect, useRef, useState, type ImgHTMLAttributes } from 'react';

// Whole-image reveal: a baseline JPEG otherwise paints progressively
// from top to bottom on a slow connection. Keep the image invisible
// until the browser reports the complete file, then reveal it at once.
// The caller keeps its existing box/placeholder, so layout does not move.
const WholeImage = forwardRef<HTMLImageElement, ImgHTMLAttributes<HTMLImageElement>>(
  function WholeImage({ src, className = '', style, onLoad, onError, ...props }, forwardedRef) {
    const [loaded, setLoaded] = useState(false);
    const imgRef = useRef<HTMLImageElement | null>(null);

    useEffect(() => {
      setLoaded(false);
      const settle = () => {
        const img = imgRef.current;
        if (img?.complete && img.naturalWidth > 0) setLoaded(true);
      };
      settle();
      // Safety check for a cached image whose load event raced React.
      // It only reveals a COMPLETE image, never a still-downloading one.
      const timer = setTimeout(settle, 1500);
      return () => clearTimeout(timer);
    }, [src]);

    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        {...props}
        ref={(el) => {
          imgRef.current = el;
          if (typeof forwardedRef === 'function') forwardedRef(el);
          else if (forwardedRef) forwardedRef.current = el;
        }}
        src={src}
        className={`${className} transition-opacity duration-300`}
        style={{ ...style, opacity: loaded ? style?.opacity : 0 }}
        onLoad={(event) => {
          setLoaded(true);
          onLoad?.(event);
        }}
        onError={(event) => {
          setLoaded(false);
          onError?.(event);
        }}
      />
    );
  },
);

export default WholeImage;
