"use client"
import { useSyncExternalStore } from "react";

const subscribe = (callback) => {
  window.addEventListener("resize", callback);
  // Must return the unsubscribe function. Calling removeEventListener here
  // removed the listener straight away, so the width never updated on resize
  // or rotation.
  return () => window.removeEventListener("resize", callback);
};

const useGetInnerWidth = () => {
  return useSyncExternalStore(
    subscribe,
    () => window.innerWidth,
    () => 0
  );
};

export default useGetInnerWidth;