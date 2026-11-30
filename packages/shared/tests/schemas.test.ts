import { describe, it, expect } from 'vitest';
import {
  CreateOrderDtoSchema,
  BangladeshPhoneRegex,
  DEFAULT_DELIVERY_ZONES,
  FragranceConcentrationEnum,
  ProductInformationCreateSchema,
  ProductInformationUpdateSchema,
  ProductWorkspaceSaveSchema,
} from '../src';

describe('Shared Zod Contracts & Validation', () => {
  describe('Bangladesh Phone Regex', () => {
    it('should validate valid BD phone numbers with or without +88', () => {
      expect(BangladeshPhoneRegex.test('01712345678')).toBe(true);
      expect(BangladeshPhoneRegex.test('+8801812345678')).toBe(true);
      expect(BangladeshPhoneRegex.test('01999999999')).toBe(true);
      expect(BangladeshPhoneRegex.test('01300000000')).toBe(true);
    });

    it('should reject invalid phone numbers', () => {
      expect(BangladeshPhoneRegex.test('01212345678')).toBe(false); // invalid operator prefix 012
      expect(BangladeshPhoneRegex.test('0171234567')).toBe(false); // too short
      expect(BangladeshPhoneRegex.test('017123456789')).toBe(false); // too long
      expect(BangladeshPhoneRegex.test('abc01712345678')).toBe(false);
    });
  });

  describe('Default Delivery Zones (3 Tiers)', () => {
    it('should provide the 3 required zones with proper charges', () => {
      expect(DEFAULT_DELIVERY_ZONES).toHaveLength(3);
      const insideDhaka = DEFAULT_DELIVERY_ZONES.find((z) => z.name === 'Inside Dhaka');
      const subDhaka = DEFAULT_DELIVERY_ZONES.find((z) => z.name === 'Sub-Dhaka / Suburban Metro');
      const outsideDhaka = DEFAULT_DELIVERY_ZONES.find((z) => z.name === 'Outside Dhaka');

      expect(insideDhaka?.charge).toBe(80.0);
      expect(subDhaka?.charge).toBe(120.0);
      expect(outsideDhaka?.charge).toBe(150.0);
    });
  });

  describe('Fragrance Concentrations', () => {
    it('should support standard fragrance concentrations', () => {
      expect(FragranceConcentrationEnum.safeParse('EDP').success).toBe(true);
      expect(FragranceConcentrationEnum.safeParse('Parfum').success).toBe(true);
      expect(FragranceConcentrationEnum.safeParse('Extrait de Parfum').success).toBe(true);
      expect(FragranceConcentrationEnum.safeParse('InvalidConcentration').success).toBe(false);
    });
  });

  describe('CreateOrderDtoSchema', () => {
    it('should accept valid checkout payload', () => {
      const payload = {
        customerName: 'Tanvir Ahmed',
        customerPhone: '01712345678',
        customerEmail: 'tanvir@example.com',
        deliveryAddress: 'House 12, Road 4, Sector 7, Uttara',
        deliveryDistrict: 'Dhaka',
        deliveryCity: 'Dhaka',
        deliveryZoneId: '123e4567-e89b-12d3-a456-426614174000',
        items: [
          {
            variantId: '123e4567-e89b-12d3-a456-426614174001',
            quantity: 1,
          },
        ],
        turnstileToken: 'test-turnstile-token-1234567890',
      };

      const result = CreateOrderDtoSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it('should reject checkout payload missing Turnstile token', () => {
      const payload = {
        customerName: 'Tanvir Ahmed',
        customerPhone: '01712345678',
        deliveryAddress: 'House 12, Road 4, Sector 7, Uttara',
        deliveryDistrict: 'Dhaka',
        deliveryCity: 'Dhaka',
        deliveryZoneId: '123e4567-e89b-12d3-a456-426614174000',
        items: [
          {
            variantId: '123e4567-e89b-12d3-a456-426614174001',
            quantity: 1,
          },
        ],
      };

      const result = CreateOrderDtoSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe('ProductInformationCreateSchema & ProductInformationUpdateSchema', () => {
    const validCreatePayload = {
      brandId: '123e4567-e89b-12d3-a456-426614174000',
      name: 'Liquid Brun Eau de Parfum',
      slug: 'liquid-brun-eau-de-parfum',
      concentration: 'EDP',
      gender: 'unisex',
      scentFamily: 'Gourmand',
      skuPrefix: 'FA-LIQBRUN',
      shortDescription: 'Warm bourbon vanilla, cinnamon, and praline luxury gourmand fragrance.',
      descriptionJson: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Rich vanilla scent.' }] }],
      },
      features: ['100% Authentic Sealed Bottle', 'Long-lasting winter projection'],
      tags: ['Winter', 'Gourmand', 'Evening'],
      seasons: ['Winter', 'Fall'],
      occasions: ['Evening / Formal', 'Date Night'],
      longevity: 'long_lasting',
      sillage: 'strong',
      perfumer: 'Hamid Merati-Kashani',
      releaseYear: 2024,
      stockStatus: 'in_stock',
      isActive: true,
      isFeatured: true,
      isNewArrival: false,
      basePrice: 0,
      notes: [{ name: 'Bergamot', noteType: 'top' }],
    };

    it('should accept valid fragrance product information payload', () => {
      const result = ProductInformationCreateSchema.safeParse(validCreatePayload);
      expect(result.success).toBe(true);
    });

    it('should reject missing scentFamily, longevity, seasons, notes, or non-kebab slug', () => {
      const invalid = ProductInformationCreateSchema.safeParse({
        ...validCreatePayload,
        slug: 'Invalid Slug!',
        scentFamily: undefined,
        longevity: undefined,
        seasons: [],
        notes: [],
        features: [],
        tags: [],
      });
      expect(invalid.success).toBe(false);
    });

    it('should allow partial updates via ProductInformationUpdateSchema', () => {
      const partial = ProductInformationUpdateSchema.safeParse({
        name: 'Liquid Brun Reserve',
        isFeatured: false,
      });
      expect(partial.success).toBe(true);
    });
  });

  describe('ProductWorkspaceSaveSchema (Draft vs Publish)', () => {
    it('allows saving an incomplete draft with only a product name', () => {
      const draftResult = ProductWorkspaceSaveSchema.safeParse({
        saveMode: 'draft',
        name: 'Khamrah Qahwa Draft',
      });
      expect(draftResult.success).toBe(true);
    });

    it('blocks publishing when pricing, SEO, variants, or media are missing', () => {
      const publishResult = ProductWorkspaceSaveSchema.safeParse({
        saveMode: 'publish',
        name: 'Khamrah Qahwa',
        slug: 'khamrah-qahwa',
      });
      expect(publishResult.success).toBe(false);
    });
  });
});
