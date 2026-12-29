import { formatCurrency } from './formatters';

export type SupplierTaxStatus = 'VAT' | 'NON_VAT';
export type ProcurementType = 'Goods' | 'Services';

export interface ProcurementTaxResult {
  grossAmount: number;
  taxBase: number;
  businessTaxLabel: string;
  businessTaxRate: number;
  businessTaxAmount: number;
  ewtLabel: string;
  ewtRate: number;
  ewtAmount: number;
  totalTaxWithheld: number;
  netAmountPayable: number;
}

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Computes Philippine government procurement withholding taxes under
 * BIR / Ease of Paying Taxes Act (RA 11976) & COA Government Accounting Manual (GAM):
 * - VAT-Registered: Tax Base = Gross / 1.12; 5% Creditable Withholding VAT + 1% EWT (Goods) or 2% EWT (Services)
 * - Non-VAT / Exempt: Tax Base = Gross; 3% Percentage Tax (Sec. 116) + 1% EWT (Goods) or 2% EWT (Services)
 */
export function calculateProcurementTax(
  grossInput: number,
  supplierStatus: SupplierTaxStatus,
  procurementType: ProcurementType
): ProcurementTaxResult {
  const grossAmount = round2(Math.max(0, Number(grossInput) || 0));
  const isVat = supplierStatus === 'VAT';
  const taxBase = isVat ? round2(grossAmount / 1.12) : grossAmount;
  const businessTaxRate = isVat ? 0.05 : 0.03;
  const ewtRate = procurementType === 'Goods' ? 0.01 : 0.02;

  const businessTaxAmount = round2(taxBase * businessTaxRate);
  const ewtAmount = round2(taxBase * ewtRate);
  const totalTaxWithheld = round2(businessTaxAmount + ewtAmount);
  const netAmountPayable = round2(Math.max(0, grossAmount - totalTaxWithheld));

  return {
    grossAmount,
    taxBase,
    businessTaxLabel: isVat
      ? '5% Creditable Withholding VAT'
      : '3% Percentage Tax (Sec. 116)',
    businessTaxRate,
    businessTaxAmount,
    ewtLabel:
      procurementType === 'Goods' ? '1% EWT (Goods)' : '2% EWT (Services)',
    ewtRate,
    ewtAmount,
    totalTaxWithheld,
    netAmountPayable,
  };
}

export function formatTaxComputationText(
  result: ProcurementTaxResult,
  supplierStatus: SupplierTaxStatus
): string {
  const lines = [`Gross Amount: ${formatCurrency(result.grossAmount)}`];

  if (supplierStatus === 'VAT') {
    lines.push(`Tax Base (Gross ÷ 1.12): ${formatCurrency(result.taxBase)}`);
  }

  lines.push(
    `Less: ${result.businessTaxLabel}: -${formatCurrency(result.businessTaxAmount)}`,
    `Less: ${result.ewtLabel}: -${formatCurrency(result.ewtAmount)}`,
    `Total Tax Withheld: -${formatCurrency(result.totalTaxWithheld)}`,
    `Net Amount Payable: ${formatCurrency(result.netAmountPayable)}`
  );

  return lines.join('\n');
}

/**
 * Inserts or replaces a previous tax breakdown block inside Particulars
 * without duplicating prior tax breakdown lines.
 */
export function mergeTaxComputationIntoParticulars(
  existingParticulars: string,
  taxBlock: string
): string {
  const cleaned = existingParticulars
    .replace(/\n*(?:Tax Computation \([^\n]*\n)?Gross Amount: [\s\S]*?Net Amount Payable: [^\n]*/g, '')
    .trimEnd();
  return cleaned ? `${cleaned}\n\n${taxBlock}` : taxBlock;
}
