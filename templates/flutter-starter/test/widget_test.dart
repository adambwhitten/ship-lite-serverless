import 'package:flutter_test/flutter_test.dart';

import 'package:flutter_starter/main.dart';

void main() {
  testWidgets('home screen renders and tap counter works', (tester) async {
    await tester.pumpWidget(const StarterApp());

    expect(find.text('Your app starts here'), findsOneWidget);
    expect(find.text('Tap me'), findsOneWidget);

    await tester.tap(find.text('Tap me'));
    await tester.pump();

    expect(find.text('Tapped 1 times'), findsOneWidget);
  });
}
