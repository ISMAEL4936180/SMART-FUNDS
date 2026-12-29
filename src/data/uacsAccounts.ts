export type UacsCategory = 'Assets' | 'Liabilities' | 'Expenses (MOOE)';

export interface UacsAccount {
  code: string;
  title: string;
  category: UacsCategory;
}

/**
 * Standard Philippine COA / DBM Unified Accounts Code Structure (UACS)
 * commonly used in DepEd school Disbursement Vouchers (MOOE, SIIF, SBFP, SBFP-OPEX).
 */
export const UACS_ACCOUNTS: UacsAccount[] = [
  // Assets
  { code: '1010102000', title: 'Petty Cash', category: 'Assets' },
  { code: '1010202000', title: 'Cash in Bank - Local Currency, Current Account', category: 'Assets' },
  { code: '1010203000', title: 'Cash in Bank - Local Currency, Savings Account', category: 'Assets' },
  { code: '1010404000', title: 'Cash - Modified Disbursement System (MDS), Regular', category: 'Assets' },
  { code: '1990101000', title: 'Advances for Operating Expenses', category: 'Assets' },

  // Liabilities
  { code: '2010101000', title: 'Accounts Payable', category: 'Liabilities' },
  { code: '2010102000', title: 'Due to Officers and Employees', category: 'Liabilities' },
  { code: '2020101000', title: 'Due to BIR', category: 'Liabilities' },

  // Expenses (MOOE)
  { code: '5020101000', title: 'Traveling Expenses - Local', category: 'Expenses (MOOE)' },
  { code: '5020201000', title: 'Training Expenses', category: 'Expenses (MOOE)' },
  { code: '5020301000', title: 'Office Supplies Expenses', category: 'Expenses (MOOE)' },
  { code: '5020305000', title: 'Food Supplies Expenses', category: 'Expenses (MOOE)' },
  { code: '5020306000', title: 'Welfare Goods Expenses', category: 'Expenses (MOOE)' },
  { code: '5020308000', title: 'Medical, Dental and Laboratory Supplies Expenses', category: 'Expenses (MOOE)' },
  { code: '5020309000', title: 'Fuel, Oil and Lubricants Expenses', category: 'Expenses (MOOE)' },
  { code: '5020321000', title: 'Semi-Expendable Machinery and Equipment Expenses', category: 'Expenses (MOOE)' },
  { code: '5020321002', title: 'Semi-Expendable - Office Equipment', category: 'Expenses (MOOE)' },
  { code: '5020321003', title: 'Semi-Expendable - ICT Equipment', category: 'Expenses (MOOE)' },
  { code: '5020322001', title: 'Semi-Expendable - Furniture and Fixtures', category: 'Expenses (MOOE)' },
  { code: '5020399000', title: 'Other Supplies and Materials Expenses', category: 'Expenses (MOOE)' },
  { code: '5020401000', title: 'Water Expenses', category: 'Expenses (MOOE)' },
  { code: '5020402000', title: 'Electricity Expenses', category: 'Expenses (MOOE)' },
  { code: '5020502000', title: 'Telephone Expenses', category: 'Expenses (MOOE)' },
  { code: '5020503000', title: 'Internet Subscription Expenses', category: 'Expenses (MOOE)' },
  { code: '5021202000', title: 'Janitorial Services', category: 'Expenses (MOOE)' },
  { code: '5021203000', title: 'Security Services', category: 'Expenses (MOOE)' },
  { code: '5021304000', title: 'Repairs and Maintenance - Buildings and Other Structures', category: 'Expenses (MOOE)' },
  { code: '5021304002', title: 'Repairs and Maintenance - School Buildings', category: 'Expenses (MOOE)' },
  { code: '5021305000', title: 'Repairs and Maintenance - Machinery and Equipment', category: 'Expenses (MOOE)' },
  { code: '5021305002', title: 'Repairs and Maintenance - Office Equipment', category: 'Expenses (MOOE)' },
  { code: '5021306000', title: 'Repairs and Maintenance - Transportation Equipment', category: 'Expenses (MOOE)' },
  { code: '5021501000', title: 'Taxes, Duties and Licenses', category: 'Expenses (MOOE)' },
  { code: '5021502000', title: 'Fidelity Bond Premiums', category: 'Expenses (MOOE)' },
  { code: '5029902000', title: 'Printing and Publication Expenses', category: 'Expenses (MOOE)' },
  { code: '5029905000', title: 'Rent/Lease Expenses', category: 'Expenses (MOOE)' },
  { code: '5029999000', title: 'Other Maintenance and Operating Expenses', category: 'Expenses (MOOE)' },
];

export const UACS_CATEGORIES: UacsCategory[] = ['Expenses (MOOE)', 'Assets', 'Liabilities'];

export function findUacsByTitle(title: string): UacsAccount | undefined {
  const norm = title.trim().toLowerCase();
  if (!norm) return undefined;
  return UACS_ACCOUNTS.find((a) => a.title.toLowerCase() === norm);
}

export function findUacsByCode(code: string): UacsAccount | undefined {
  const norm = code.trim();
  if (!norm) return undefined;
  return UACS_ACCOUNTS.find((a) => a.code === norm);
}
