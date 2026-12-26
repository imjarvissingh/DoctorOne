'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <>
      <h1>Something went wrong · कुछ गड़बड़ हुई</h1>
      <button type="button" onClick={reset}>
        ↻
      </button>
    </>
  );
}
