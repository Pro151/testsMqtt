let scope = new Object({
  publish: [],
  subscribe: [],
  response: {},
  kafka: []
});

const getRandomNumber = () => {
  return Math.floor(Math.random() * 899999 + 100000);
};

const getRandomChars = (length = 6) => {
  const randomChars = 'abcdefghijklmnopqrstuvwxyz';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += randomChars.charAt(
      Math.floor(Math.random() * randomChars.length)
    );
  }
  return result;
};

export function unwrap(str) {
  let first, second, third, random;
  if (str.includes('{')) {
    first = str.split('{');
    second = first[1].split('}');
    second[1] !== '' ? (third = second[1]) : (third = '');
    second = second[0];
    if (str.includes('randint')) {
      random = getRandomNumber().toString();
    } else if (str.includes('randchar')) {
      random = getRandomChars();
    }
    scope[second] = random;
    str = first[0] + random + third;
  } else if (str.includes('[')) {
    first = str.split('[');
    second = first[1].split(']');
    second[1] !== '' ? (third = second[1]) : (third = '');
    second = second[0];
    str = first[0] + scope[second] + third;
  } else if (str.includes('env.')) {
    const envVar = str.split('.')[1];
    str = (1, eval)(`Cypress.env("${envVar.toUpperCase()}")`);
  } else if (str.includes('randstring=')) {
    const numOfChars = str.split('=')[1];
    str = getRandomChars(parseInt(numOfChars));
  }
  return str;
}

export function unwrapTable(obj) {
  obj.forEach((item) => {
    for (const [key, value] of Object.entries(item)) {
      item[key] = unwrap(value);
    }
  });
  return obj;
}

export function compare(key, firstParam, condition, secondParam) {
  switch (key) {
    case 'assert':
      if (firstParam === 'response.status') {
        return new Function(
          'response',
          `expect(${firstParam}).${condition}(${secondParam})`
        );
      } else {
        return new Function(
          'response',
          `expect(${firstParam}).${condition}('${secondParam}')`
        );
      }
    case 'compare':
      return new Function(
        'responseOld',
        'responseNew',
        `expect(${firstParam}).${condition}(${secondParam})`
      );
    default:
      break;
  }
}

export function getValue(value) {
  return scope[value];
}

export function setValue(item, value) {
  return (scope[item] = value);
}

export function updateStack(msg, operation) {
  return scope[operation].push(msg);
}

export function getStack(operation) {
  return scope[operation];
}

export function replace(str) {
  return str.replace(/\s/g, '');
}

export function halt(s) {
  return new Promise((resolve) => {
    setTimeout(resolve, s * 1000);
  });
}
