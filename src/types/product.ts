export type DimensionUnit = 'mm' | 'cm' | 'm';

export interface ProductDimensions {
  height: number; // stored internally in metres
  width: number;  // stored internally in metres
  depth: number;  // stored internally in metres
  unit: 'metres';
}

export interface Product {
  product_id: string;
  product_name: string;
  description: string;
  model_glb: string;
  model_usdz?: string;
  thumbnail: string;
  dimensions: ProductDimensions;
  display_unit: DimensionUnit;
  model_scale: number;
  dimensions_confirmed: boolean;
  material: string;
  finish: string;
  category: string;
  published: boolean;
  updated_at: string;
  model_file_name?: string;
  model_file_size?: number;
  usdz_file_name?: string;
  usdz_file_size?: number;
}

export interface ProductInput {
  product_id: string;
  product_name: string;
  description: string;
  model_glb: string;
  model_usdz?: string;
  thumbnail: string;
  dimensions: ProductDimensions;
  display_unit: DimensionUnit;
  model_scale: number;
  dimensions_confirmed: boolean;
  material: string;
  finish: string;
  category: string;
  published: boolean;
  model_file_name?: string;
  model_file_size?: number;
  usdz_file_name?: string;
  usdz_file_size?: number;
}

export interface AppSettings {
  defaultUnit: DimensionUnit;
  companyName: string;
  githubOwner: string;
  githubRepo: string;
  githubBranch: string;
}
