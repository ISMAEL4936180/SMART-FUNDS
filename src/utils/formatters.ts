export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(dateString: string): string {
  if (!dateString) return '-';
  const parts = dateString.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const date = new Date(year, month, day);
    if (!isNaN(date.getTime())) {
      const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${monthNames[month]} ${day}, ${year}`;
    }
  }
  return dateString;
}

export function formatReportDate(dateString: string): string {
  if (!dateString) return '-';
  const parts = dateString.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const monthNames = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
    return `${monthNames[month]} ${day}, ${year}`;
  }
  return dateString;
}

export function getMonthLabel(yearMonth: string): string {
  // yearMonth: "2026-10"
  const [year, month] = yearMonth.split('-');
  const monthIndex = parseInt(month, 10) - 1;
  const monthNames = [
    'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
    'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
  ];
  return `${monthNames[monthIndex] || ''} ${year}`;
}

export function getQuarterMonths(quarter: 1 | 2 | 3 | 4): number[] {
  switch (quarter) {
    case 1: return [1, 2, 3];
    case 2: return [4, 5, 6];
    case 3: return [7, 8, 9];
    case 4: return [10, 11, 12];
  }
}

export function getQuarterLabel(q: 1 | 2 | 3 | 4): string {
  switch (q) {
    case 1: return 'Q1 (Jan-Mar)';
    case 2: return 'Q2 (Apr-Jun)';
    case 3: return 'Q3 (Jul-Sep)';
    case 4: return 'Q4 (Oct-Dec)';
  }
}

export function getMonthEndDate(yearMonth: string): string {
  if (!yearMonth) return '';
  const [yearStr, monthStr] = yearMonth.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  if (isNaN(year) || isNaN(month)) return yearMonth;
  const lastDay = new Date(year, month, 0).getDate();
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return `${monthNames[month - 1]} ${lastDay}, ${year}`;
}

export function formatAccountingAmount(amount: number, isDeduction: boolean = false): string {
  if (amount === 0) return '-';
  const formatted = formatNumber(Math.abs(amount));
  return isDeduction || amount < 0 ? `(${formatted})` : formatted;
}

export function amountToWords(amount: number): string {
  if (amount === 0) return 'Zero Pesos Only';
  const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
  const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const scales = ['', 'Thousand', 'Million', 'Billion'];

  function convertGroup(n: number): string {
    let s = '';
    const hundred = Math.floor(n / 100);
    const rest = n % 100;
    if (hundred > 0) {
      s += units[hundred] + ' Hundred';
      if (rest > 0) s += ' ';
    }
    if (rest >= 20) {
      const ten = Math.floor(rest / 10);
      const unit = rest % 10;
      s += tens[ten];
      if (unit > 0) s += '-' + units[unit];
    } else if (rest >= 10) {
      s += teens[rest - 10];
    } else if (rest > 0) {
      s += units[rest];
    }
    return s;
  }

  const rounded = Math.round(Math.abs(amount) * 100) / 100;
  const pesos = Math.floor(rounded);
  const centavos = Math.round((rounded - pesos) * 100);

  if (pesos === 0 && centavos === 0) return 'Zero Pesos Only';

  let words = '';
  if (pesos > 0) {
    let tempPesos = pesos;
    let groupIdx = 0;
    const groups: string[] = [];
    while (tempPesos > 0) {
      const groupVal = tempPesos % 1000;
      if (groupVal > 0) {
        const groupWord = convertGroup(groupVal);
        const scaleWord = scales[groupIdx] ? ' ' + scales[groupIdx] : '';
        groups.unshift(groupWord + scaleWord);
      }
      tempPesos = Math.floor(tempPesos / 1000);
      groupIdx++;
    }
    words = groups.join(' ') + (pesos === 1 ? ' Peso' : ' Pesos');
  }

  if (centavos > 0) {
    const centavoWords = convertGroup(centavos);
    words += (words ? ' and ' : '') + centavoWords + (centavos === 1 ? ' Centavo' : ' Centavos');
  }

  return words + ' Only';
}
