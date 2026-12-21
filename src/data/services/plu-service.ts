import pluDataset from '@/data/plu-codes.json';

export interface PluItem {
  plu: string;
  category: string;
  commodity: string;
  variety: string;
  size: string;
  aka: string;
}

export interface MappedPluProduce {
  code: string;
  name: string;
  category: string;
  days: number;
}

const PLU_ITEMS: PluItem[] = pluDataset as PluItem[];

const PLU_MAP = new Map<string, PluItem>();
for (const item of PLU_ITEMS) {
  PLU_MAP.set(item.plu, item);
}

function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function mapCategoryAndShelfLife(ifpsCategory: string): { category: string; days: number } {
  const cat = ifpsCategory.toLowerCase();
  if (cat.includes('dried')) {
    return { category: 'Buah Kering', days: 90 };
  }
  if (cat.includes('nut')) {
    return { category: 'Biji-bijian & Kacang', days: 60 };
  }
  if (cat.includes('herb')) {
    return { category: 'Bumbu Dapur', days: 7 };
  }
  if (cat.includes('vegetable')) {
    return { category: 'Sayuran', days: 6 };
  }
  if (cat.includes('fruit')) {
    return { category: 'Buah-buahan', days: 8 };
  }
  return { category: 'Bahan Segar', days: 7 };
}

export const pluService = {
  getTotalCount(): number {
    return PLU_ITEMS.length;
  },

  findByCode(rawCode: string): { item: PluItem; isOrganic: boolean } | null {
    const cleaned = rawCode.trim();
    const exact = PLU_MAP.get(cleaned);
    if (exact) {
      return { item: exact, isOrganic: false };
    }

    // Standar IFPS: kode 5 digit diawali '9' menandakan produk organik
    if (cleaned.length === 5 && cleaned.startsWith('9')) {
      const baseCode = cleaned.slice(1);
      const baseItem = PLU_MAP.get(baseCode);
      if (baseItem) {
        return { item: baseItem, isOrganic: true };
      }
    }

    return null;
  },

  search(query: string, limit = 25): PluItem[] {
    const q = query.trim().toLowerCase();
    if (!q) {
      return PLU_ITEMS.slice(0, limit);
    }

    const results: PluItem[] = [];
    for (const item of PLU_ITEMS) {
      if (
        item.plu.includes(q) ||
        item.commodity.toLowerCase().includes(q) ||
        item.variety.toLowerCase().includes(q) ||
        item.aka.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      ) {
        results.push(item);
        if (results.length >= limit) break;
      }
    }
    return results;
  },

  mapToProduce(item: PluItem, isOrganic = false): MappedPluProduce {
    const commodity = toTitleCase(item.commodity);
    const variety = item.variety ? ` (${item.variety})` : '';
    const organicPrefix = isOrganic ? 'Organic ' : '';
    const { category, days } = mapCategoryAndShelfLife(item.category);

    return {
      code: isOrganic ? `9${item.plu}` : item.plu,
      name: `${organicPrefix}${commodity}${variety}`,
      category,
      days,
    };
  },
};
