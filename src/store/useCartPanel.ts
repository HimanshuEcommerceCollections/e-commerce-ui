"use client";
import { create } from "zustand";

interface CartPanelState {
  open: boolean;
  show: () => void;
  hide: () => void;
}

/** Whether the slide-in cart panel is open, shared by the header and the "Added to cart" message. */
export const useCartPanel = create<CartPanelState>()((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));
