export const getBusinessInitials = (businessName) => {
  if (!businessName || typeof businessName !== 'string') {
    return '';
  }
  
  try {
    const words = businessName.split(' ');
    let initials = '';
    
    for (const word of words) {
      if (word.length > 0) {
        initials += word[0].toUpperCase();
      }
    }
    
    if (initials.length > 2) {
      initials = initials.substring(0, 2);
    }
    
    return initials;
  } catch (_error) {
    return '';
  }
};
