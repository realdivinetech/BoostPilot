
const formatPrice = (amount, currency, isBalance = false) => {
  if (amount === 0) return `${currency} 0.00`;
  
  let precision = 2;
  const absAmount = Math.abs(amount);
  
  if (absAmount < 0.1) {
        precision = 6;
    } else if (absAmount < 1.0) {
        precision = 4;
    }
    
    if (isBalance && absAmount >= 0.1) {
        precision = 2;
    }

  return `${currency} ${amount.toLocaleString(undefined, { 
    minimumFractionDigits: precision, 
    maximumFractionDigits: precision 
  })}`;
};

console.log(formatPrice(0.021002, 'USD', true));
console.log(formatPrice(0.7, 'USD', true));
console.log(formatPrice(100.5, 'USD', true));
console.log(formatPrice(0.000021, 'USD', false));
