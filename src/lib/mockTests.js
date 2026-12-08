// Free practice (mock) tests, one per career field, in the style of Pakistani entry tests.
// answer = index of the correct option.
export const MOCK_MINUTES = 15;

export const MOCK_INFO = {
  tech: { title: 'Computer Science / IT', style: 'NTS / university CS entry-test style: computing basics, logic and maths' },
  engineering: { title: 'Engineering', style: 'ECAT style: physics and mathematics' },
  medical: { title: 'Medical', style: 'MDCAT style: biology and chemistry' },
  business: { title: 'Business', style: 'BBA admission-test style: quantitative, English and business basics' },
};

export const QUESTION_BANK = {
  tech: [
    { q: 'Which of these is NOT an input device?', options: ['Keyboard', 'Mouse', 'Monitor', 'Scanner'], answer: 2, explain: 'A monitor shows output; it does not send data into the computer.' },
    { q: '1 byte is equal to how many bits?', options: ['4', '8', '16', '32'], answer: 1, explain: '1 byte = 8 bits.' },
    { q: 'What is the binary form of the decimal number 10?', options: ['1010', '1100', '1001', '1110'], answer: 0, explain: '10 = 8 + 2 = 1010 in binary.' },
    { q: 'Which language is mainly used to structure web pages?', options: ['HTML', 'Python', 'C++', 'SQL'], answer: 0, explain: 'HTML gives a web page its structure.' },
    { q: 'CPU stands for:', options: ['Central Processing Unit', 'Computer Personal Unit', 'Central Program Utility', 'Control Processing Unit'], answer: 0, explain: 'The CPU is the Central Processing Unit.' },
    { q: 'What comes next: 2, 4, 8, 16, ?', options: ['24', '30', '32', '36'], answer: 2, explain: 'Each number doubles: 16 × 2 = 32.' },
    { q: 'RAM is which type of memory?', options: ['Permanent', 'Volatile', 'Read-only', 'Optical'], answer: 1, explain: 'RAM loses its data when power is switched off, so it is volatile.' },
    { q: 'In programming, a loop is used to:', options: ['Store data permanently', 'Repeat a set of instructions', 'Draw graphics', 'Connect to the internet'], answer: 1, explain: 'Loops repeat instructions.' },
    { q: 'Which of these is an operating system?', options: ['Windows', 'Google Chrome', 'MS Word', 'Photoshop'], answer: 0, explain: 'Windows is an operating system; the others are applications.' },
    { q: 'If A = 1, B = 2, C = 3 …, what is the total of C + A + B?', options: ['5', '6', '7', '8'], answer: 1, explain: '3 + 1 + 2 = 6.' },
    { q: 'Which logic gate gives output 1 only when both inputs are 1?', options: ['OR', 'AND', 'NOT', 'XOR'], answer: 1, explain: 'An AND gate needs both inputs to be 1.' },
    { q: '1 kilobyte (KB) is equal to:', options: ['1000 bits', '1024 bytes', '1024 bits', '100 bytes'], answer: 1, explain: 'In computing, 1 KB = 1024 bytes.' },
    { q: 'Which data structure works on First-In-First-Out (FIFO)?', options: ['Stack', 'Queue', 'Tree', 'Graph'], answer: 1, explain: 'A queue serves items in the order they arrived.' },
    { q: 'What is the value of 5 % 2 (remainder) in most programming languages?', options: ['0', '1', '2', '2.5'], answer: 1, explain: '5 divided by 2 leaves a remainder of 1.' },
    { q: 'Which of these is a search engine?', options: ['Google', 'Facebook', 'WhatsApp', 'Excel'], answer: 0, explain: 'Google is a search engine.' },
  ],
  engineering: [
    { q: 'The SI unit of force is:', options: ['Joule', 'Newton', 'Watt', 'Pascal'], answer: 1, explain: 'Force is measured in newtons (N).' },
    { q: 'Using v = u + at with u = 0, a = 2 m/s² and t = 5 s, v is:', options: ['5 m/s', '7 m/s', '10 m/s', '2.5 m/s'], answer: 2, explain: 'v = 0 + 2 × 5 = 10 m/s.' },
    { q: 'The unit of electrical resistance is:', options: ['Volt', 'Ampere', 'Ohm', 'Tesla'], answer: 2, explain: 'Resistance is measured in ohms (Ω).' },
    { q: "According to Ohm's law, V equals:", options: ['I / R', 'I × R', 'R / I', 'I + R'], answer: 1, explain: 'V = IR.' },
    { q: 'The derivative of x² with respect to x is:', options: ['x', '2x', 'x³/3', '2'], answer: 1, explain: 'd/dx (x²) = 2x.' },
    { q: 'Acceleration due to gravity on Earth is about:', options: ['9.8 m/s²', '98 m/s²', '1.6 m/s²', '0.98 m/s²'], answer: 0, explain: 'g ≈ 9.8 m/s².' },
    { q: 'sin 90° equals:', options: ['0', '1', '0.5', 'Undefined'], answer: 1, explain: 'sin 90° = 1.' },
    { q: 'Work done is equal to:', options: ['Force × displacement', 'Force ÷ displacement', 'Mass × acceleration', 'Power ÷ time'], answer: 0, explain: 'W = F × d (in the direction of the force).' },
    { q: 'The speed of light in vacuum is about:', options: ['3 × 10⁸ m/s', '3 × 10⁶ m/s', '3 × 10⁵ m/s', '340 m/s'], answer: 0, explain: 'c ≈ 3 × 10⁸ m/s (340 m/s is the speed of sound).' },
    { q: 'The formula for kinetic energy is:', options: ['mgh', '½mv²', 'mv', '½mv'], answer: 1, explain: 'K.E. = ½mv².' },
    { q: 'Solve: 2x + 6 = 14', options: ['x = 3', 'x = 4', 'x = 5', 'x = 6'], answer: 1, explain: '2x = 8, so x = 4.' },
    { q: 'Which of these is a vector quantity?', options: ['Mass', 'Speed', 'Velocity', 'Time'], answer: 2, explain: 'Velocity has both size and direction.' },
    { q: 'Resistors of 4 Ω and 6 Ω are joined in series. The total resistance is:', options: ['2.4 Ω', '10 Ω', '24 Ω', '1.5 Ω'], answer: 1, explain: 'In series, R = 4 + 6 = 10 Ω.' },
    { q: 'The slope of the line y = 3x + 2 is:', options: ['2', '3', '5', '1/3'], answer: 1, explain: 'In y = mx + c, the slope m is 3.' },
    { q: 'The SI unit of power is:', options: ['Joule', 'Watt', 'Newton', 'Volt'], answer: 1, explain: 'Power is measured in watts (W).' },
  ],
  medical: [
    { q: 'Which organelle is called the powerhouse of the cell?', options: ['Nucleus', 'Ribosome', 'Mitochondria', 'Golgi body'], answer: 2, explain: 'Mitochondria make most of the cell’s energy (ATP).' },
    { q: 'Normal human body temperature is about:', options: ['37 °C', '40 °C', '32 °C', '98 °C'], answer: 0, explain: 'About 37 °C (98.6 °F).' },
    { q: 'Red blood cells carry oxygen using:', options: ['Insulin', 'Haemoglobin', 'Keratin', 'Chlorophyll'], answer: 1, explain: 'Haemoglobin binds oxygen.' },
    { q: 'How many chambers does the human heart have?', options: ['2', '3', '4', '5'], answer: 2, explain: 'Two atria and two ventricles.' },
    { q: 'The chemical formula of water is:', options: ['H₂O', 'CO₂', 'O₂', 'H₂O₂'], answer: 0, explain: 'Water is H₂O.' },
    { q: 'The pH of a neutral solution at 25 °C is:', options: ['0', '7', '14', '1'], answer: 1, explain: 'Neutral pH is 7.' },
    { q: 'The basic unit of heredity is the:', options: ['Cell', 'Gene', 'Tissue', 'Organ'], answer: 1, explain: 'Genes carry inherited information.' },
    { q: 'Insulin is produced by the:', options: ['Liver', 'Pancreas', 'Kidney', 'Stomach'], answer: 1, explain: 'The pancreas makes insulin.' },
    { q: 'The atomic number of carbon is:', options: ['6', '12', '8', '14'], answer: 0, explain: 'Carbon has 6 protons (its mass number is 12).' },
    { q: 'The largest organ of the human body is the:', options: ['Liver', 'Skin', 'Brain', 'Lungs'], answer: 1, explain: 'The skin is the largest organ.' },
    { q: 'Which blood group is known as the universal donor?', options: ['AB+', 'O−', 'A+', 'B−'], answer: 1, explain: 'O negative red cells can be given to any blood group.' },
    { q: 'Green plants make their food by:', options: ['Respiration', 'Photosynthesis', 'Digestion', 'Transpiration'], answer: 1, explain: 'Photosynthesis uses light to make glucose.' },
    { q: 'DNA stands for:', options: ['Deoxyribonucleic acid', 'Dinitro acid', 'Deoxyribose nitrogen acid', 'Double nucleic acid'], answer: 0, explain: 'DNA = deoxyribonucleic acid.' },
    { q: 'The main job of the kidneys is to:', options: ['Pump blood', 'Filter blood and make urine', 'Digest food', 'Make bile'], answer: 1, explain: 'Kidneys filter waste from the blood.' },
    { q: "Avogadro's number is about:", options: ['6.02 × 10²³', '3 × 10⁸', '9.8', '1.6 × 10⁻¹⁹'], answer: 0, explain: 'One mole contains 6.02 × 10²³ particles.' },
  ],
  business: [
    { q: 'Profit is equal to:', options: ['Revenue − Cost', 'Cost − Revenue', 'Revenue × Cost', 'Revenue ÷ Cost'], answer: 0, explain: 'Profit = revenue − cost.' },
    { q: 'What is 20% of 500?', options: ['50', '100', '120', '200'], answer: 1, explain: '0.20 × 500 = 100.' },
    { q: 'An item is bought for Rs 80 and sold for Rs 100. The profit percentage on cost is:', options: ['20%', '25%', '80%', '100%'], answer: 1, explain: 'Profit 20 ÷ cost 80 = 25%.' },
    { q: 'Choose the word closest in meaning to "abundant":', options: ['Scarce', 'Plentiful', 'Small', 'Rare'], answer: 1, explain: 'Abundant means plentiful.' },
    { q: 'In accounting, "assets" are:', options: ['What a business owns', 'What a business owes', 'Its expenses', 'Its taxes'], answer: 0, explain: 'Assets are things the business owns.' },
    { q: 'Simple interest on Rs 1,000 at 10% per year for 2 years is:', options: ['Rs 100', 'Rs 200', 'Rs 1,200', 'Rs 20'], answer: 1, explain: '1,000 × 10% × 2 = Rs 200.' },
    { q: 'When price falls, people usually buy more. This is the law of:', options: ['Supply', 'Demand', 'Returns', 'Taxation'], answer: 1, explain: 'The law of demand.' },
    { q: 'Choose the correct word: "She ___ to school every day."', options: ['go', 'goes', 'going', 'gone'], answer: 1, explain: 'Third-person singular present: she goes.' },
    { q: 'Marketing mainly focuses on:', options: ["Customers' needs", 'Machines', 'Taxes only', 'Building repair'], answer: 0, explain: 'Marketing is about understanding and meeting customer needs.' },
    { q: 'The average of 10, 20 and 30 is:', options: ['15', '20', '25', '60'], answer: 1, explain: '(10 + 20 + 30) ÷ 3 = 20.' },
    { q: 'A person who starts a new business is called an:', options: ['Employee', 'Entrepreneur', 'Customer', 'Auditor'], answer: 1, explain: 'An entrepreneur starts and runs a new business.' },
    { q: 'The currency of Pakistan is the:', options: ['Rupee', 'Taka', 'Dirham', 'Riyal'], answer: 0, explain: 'The Pakistani rupee.' },
    { q: 'Choose the word opposite in meaning to "expand":', options: ['Grow', 'Contract', 'Increase', 'Extend'], answer: 1, explain: 'Contract is the opposite of expand.' },
    { q: 'If 5 pens cost Rs 75, how much do 8 pens cost?', options: ['Rs 100', 'Rs 120', 'Rs 125', 'Rs 150'], answer: 1, explain: 'One pen costs Rs 15, so 8 × 15 = Rs 120.' },
    { q: 'A liability is:', options: ['Money the business owes', 'Something the business owns', 'The business profit', 'The business sales'], answer: 0, explain: 'Liabilities are amounts the business owes.' },
  ],
};

// Random order for each attempt
export function shuffled(list) {
  const a = list.map((q, i) => ({ ...q, id: i }));
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
