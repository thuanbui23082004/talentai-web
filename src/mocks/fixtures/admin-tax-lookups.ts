import type { components } from '@/lib/api/generated/schema';
export const demoTaxIndustries: components['schemas']['AdminTaxIndustry'][] = [
  { code: '6201', name: 'Lập trình máy vi tính (dữ liệu minh họa)', isMain: true },
  { code: '6209', name: 'Dịch vụ công nghệ thông tin (dữ liệu minh họa)', isMain: false },
];
export const demoHouseholdBusiness: components['schemas']['AdminHouseholdBusiness'] = {
  code: '000000000000', name: 'Hộ kinh doanh minh họa', ownerName: 'Chủ hộ minh họa',
  address: 'Địa chỉ minh họa', taxDepartment: 'Cơ quan thuế minh họa',
  status: 'Dữ liệu minh họa, chưa xác minh', isActive: false,
};
