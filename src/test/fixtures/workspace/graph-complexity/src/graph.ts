export function directRecursion(value: number): number {
  if (value <= 0) {
    return 0;
  }
  return directRecursion(value - 1);
}

export function indirectA(value: number): number {
  return indirectB(value);
}

export function indirectB(value: number): number {
  return indirectA(value);
}

export function deepEntry(): number {
  return deep1();
}

function deep1(): number {
  return deep2();
}
function deep2(): number {
  return deep3();
}
function deep3(): number {
  return deep4();
}
function deep4(): number {
  return deep5();
}
function deep5(): number {
  return deep6();
}
function deep6(): number {
  return deep7();
}
function deep7(): number {
  return deep8();
}
function deep8(): number {
  return deep9();
}
function deep9(): number {
  return deep10();
}
function deep10(): number {
  return 10;
}

export function sharedDependency(): number {
  return 1;
}

export class LeftOwner {
  run(): number {
    return sharedDependency();
  }
}

export class RightOwner {
  run(): number {
    return sharedDependency();
  }
}
