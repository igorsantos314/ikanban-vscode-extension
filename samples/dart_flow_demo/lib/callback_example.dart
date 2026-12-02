class CallbackExample {
  void run() {
    final callback = () {
      sharedCallback();
    };
    callback();
    recursive(3);
  }

  void recursive(int value) {
    if (value > 0) {
      recursive(value - 1);
    }
  }
}

void sharedCallback() {}
