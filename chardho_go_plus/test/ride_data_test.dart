import 'package:flutter_test/flutter_test.dart';

import 'package:chardho_go_plus/models/ride_data.dart';

void main() {
  const hindupurBusStand = RideDestination(
    'Hindupur Bus Stand',
    13.8277,
    77.4930,
  );
  const busStand = Coordinates(13.8277, 77.4930);

  test('same pickup and destination produce zero distance and minimum fare', () {
    final estimate = RideEstimator.estimate(
      from: busStand,
      to: hindupurBusStand,
      vehicle: VehiclePlan.options[0],
    );

    expect(estimate.distanceKm, closeTo(0, 0.0001));
    expect(estimate.travelMinutes, 3);
    expect(estimate.fare, 30);
  });

  test('preserves the existing auto fare and travel estimate formula', () {
    const pickup = Coordinates(13.8277, 77.4930);
    const destination = RideDestination('Nearby', 13.8318, 77.4987);
    final distance = RideEstimator.distanceInKm(
      pickup,
      const Coordinates(13.8318, 77.4987),
    );

    final estimate = RideEstimator.estimate(
      from: pickup,
      to: destination,
      vehicle: VehiclePlan.options[1],
    );

    expect(estimate.distanceKm, closeTo(distance, 0.000001));
    expect(estimate.fare, (30 + 11 * distance).round().clamp(50, 1 << 31));
    expect(
      estimate.travelMinutes,
      (distance / 20 * 60).round().clamp(5, 1 << 31),
    );
  });
}
