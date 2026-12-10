import { useEffect, useState } from "react";

// A value that settles before it is used. The library's search box writes to
// the address on every keystroke; the server is asked once the typing pauses,
// so one search is one request rather than one per letter.
export default function useDebouncedValue(value, delay = 300) {
  const [settled, setSettled] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return settled;
}