import { BadRequestException } from '@nestjs/common';
import { assertZoneMatchesDistrict } from '../src/modules/orders/orders.repository';

describe('assertZoneMatchesDistrict', () => {
  it('accepts Inside Dhaka for Dhaka and Outside Dhaka for any other district', () => {
    expect(() => assertZoneMatchesDistrict('Inside Dhaka', 'Dhaka')).not.toThrow();
    expect(() => assertZoneMatchesDistrict('Outside Dhaka', 'Rajshahi')).not.toThrow();
  });

  it('rejects the cheaper Inside Dhaka zone for a district outside Dhaka', () => {
    expect(() => assertZoneMatchesDistrict('Inside Dhaka', 'Rajshahi')).toThrow(
      BadRequestException,
    );
  });

  it('requires Sub Dhaka for the outer Dhaka areas, Gazipur and Narayanganj', () => {
    expect(() => assertZoneMatchesDistrict('Sub Dhaka', 'Dhaka', 'Savar')).not.toThrow();
    expect(() => assertZoneMatchesDistrict('Sub Dhaka', 'Gazipur', 'Tongi')).not.toThrow();
    expect(() => assertZoneMatchesDistrict('Inside Dhaka', 'Dhaka', 'Keraniganj')).toThrow(
      BadRequestException,
    );
    expect(() => assertZoneMatchesDistrict('Sub Dhaka', 'Dhaka', 'Gulshan')).toThrow(
      BadRequestException,
    );
  });

  it('rejects Outside Dhaka for Dhaka and any zone that is neither of the two', () => {
    expect(() => assertZoneMatchesDistrict('Outside Dhaka', 'Dhaka')).toThrow(BadRequestException);
    expect(() => assertZoneMatchesDistrict('Suburban Metro', 'Gazipur')).toThrow(
      BadRequestException,
    );
  });
});
