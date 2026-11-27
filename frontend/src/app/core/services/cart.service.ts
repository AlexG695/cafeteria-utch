import { Injectable, computed, signal } from '@angular/core';
import { ServiceCategoryResponseDTO } from '../models/api.models';

export interface CartItem {
  categoryId: number;
  name: string;
  responsibleAreaName: string | null;
  price: number;
  imageUrl?: string | null;
  quantity: number;
  notes: string;
}

interface StoredCartState {
  items: CartItem[];
  generalNotes: string;
}

export const CART_STORAGE_KEY = 'utch_cafeteria_cart';

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly initialState = this.loadState();
  private readonly itemsSignal = signal<CartItem[]>(this.initialState.items);
  private readonly generalNotesSignal = signal<string>(this.initialState.generalNotes);

  readonly items = this.itemsSignal.asReadonly();
  readonly generalNotes = this.generalNotesSignal.asReadonly();

  readonly totalItems = computed(() =>
    this.itemsSignal().reduce((total, item) => total + item.quantity, 0)
  );

  readonly totalAmount = computed(() => {
    const sum = this.itemsSignal().reduce((acc, item) => acc + item.price * item.quantity, 0);
    return Math.round(sum * 100) / 100;
  });

  readonly isEmpty = computed(() => this.itemsSignal().length === 0);

  getItemQuantity(categoryId: number): number {
    return this.itemsSignal().find((item) => item.categoryId === categoryId)?.quantity ?? 0;
  }

  getItemSubtotal(item: CartItem): number {
    return Math.round(item.price * item.quantity * 100) / 100;
  }

  addItem(category: ServiceCategoryResponseDTO, quantity = 1, notes = ''): void {
    const safeDelta = Math.max(1, Math.min(99, Math.trunc(quantity)));
    const safePrice = typeof category.price === 'number' && Number.isFinite(category.price)
      ? category.price
      : 0;

    this.itemsSignal.update((current) => {
      const existing = current.find((item) => item.categoryId === category.id);
      if (existing) {
        return current.map((item) =>
          item.categoryId === category.id
            ? {
                ...item,
                price: safePrice,
                name: category.name,
                responsibleAreaName: category.responsibleAreaName,
                imageUrl: category.imageUrl,
                quantity: Math.min(99, item.quantity + safeDelta),
                notes: notes.trim() ? notes.trim() : item.notes,
              }
            : item
        );
      }
      return [
        ...current,
        {
          categoryId: category.id,
          name: category.name,
          responsibleAreaName: category.responsibleAreaName,
          price: safePrice,
          imageUrl: category.imageUrl,
          quantity: safeDelta,
          notes: notes.trim(),
        },
      ];
    });
    this.persistState();
  }

  syncPrices(categories: ServiceCategoryResponseDTO[]): void {
    if (this.itemsSignal().length === 0 || categories.length === 0) return;

    const byId = new Map<number, ServiceCategoryResponseDTO>(
      categories.map((cat) => [cat.id, cat])
    );

    let changed = false;
    const updated = this.itemsSignal().map((item) => {
      const fresh = byId.get(item.categoryId);
      if (!fresh) return item;
      const freshPrice = typeof fresh.price === 'number' ? fresh.price : 0;
      if (
        item.price !== freshPrice ||
        item.name !== fresh.name ||
        item.responsibleAreaName !== fresh.responsibleAreaName
      ) {
        changed = true;
        return {
          ...item,
          price: freshPrice,
          name: fresh.name,
          responsibleAreaName: fresh.responsibleAreaName,
          imageUrl: fresh.imageUrl,
        };
      }
      return item;
    });

    if (changed) {
      this.itemsSignal.set(updated);
      this.persistState();
    }
  }

  updateQuantity(categoryId: number, quantity: number): void {
    const normalized = Math.trunc(quantity);
    if (normalized <= 0) {
      this.removeItem(categoryId);
      return;
    }

    const capped = Math.min(99, normalized);
    this.itemsSignal.update((current) =>
      current.map((item) =>
        item.categoryId === categoryId ? { ...item, quantity: capped } : item
      )
    );
    this.persistState();
  }

  updateItemNotes(categoryId: number, notes: string): void {
    this.itemsSignal.update((current) =>
      current.map((item) =>
        item.categoryId === categoryId ? { ...item, notes: notes.slice(0, 250) } : item
      )
    );
    this.persistState();
  }

  setGeneralNotes(notes: string): void {
    this.generalNotesSignal.set(notes.slice(0, 1000));
    this.persistState();
  }

  removeItem(categoryId: number): void {
    this.itemsSignal.update((current) =>
      current.filter((item) => item.categoryId !== categoryId)
    );
    this.persistState();
  }

  clearCart(): void {
    this.itemsSignal.set([]);
    this.generalNotesSignal.set('');
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }

  private persistState(): void {
    try {
      const payload: StoredCartState = {
        items: this.itemsSignal(),
        generalNotes: this.generalNotesSignal(),
      };
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }

  private loadState(): StoredCartState {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return { items: [], generalNotes: '' };
      const parsed = JSON.parse(raw) as Partial<StoredCartState>;
      const validItems = Array.isArray(parsed.items)
        ? parsed.items
            .filter(
              (item): item is CartItem =>
                typeof item?.categoryId === 'number' &&
                typeof item?.name === 'string' &&
                typeof item?.quantity === 'number' &&
                item.quantity > 0
            )
            .map((item) => ({
              ...item,
              price: typeof item.price === 'number' && Number.isFinite(item.price) ? item.price : 0,
            }))
        : [];
      return {
        items: validItems,
        generalNotes: typeof parsed.generalNotes === 'string' ? parsed.generalNotes : '',
      };
    } catch {
      return { items: [], generalNotes: '' };
    }
  }
}
