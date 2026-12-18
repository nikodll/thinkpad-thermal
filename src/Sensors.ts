import GObject from 'gi://GObject'

import ConsoleUtil from './Console.js'
import LsblkUtil from './Lsblk.js'
import LscpuUtil from './Lscpu.js'

export default class SensorsUtil extends ConsoleUtil {
  static {
    GObject.registerClass(
      {
        Signals: {
          updated: {
            param_types: [GObject.TYPE_JSOBJECT],
          },
        },
      },
      SensorsUtil
    )
  }
  private static NOTIFY = ['cpu', 'hdd', 'fan', 'other']
  private static IS = {
    INPUT: /_input$/,
    TEMP_INPUT: /^temp\d*_input$/,
    FANS: /^fan/i,
    CPU: /^coretemp/i,
    DRIVETEMP: /^drivetemp/i,
    NVME: /^nvme/i,
    TPISA: /^thinkpad-isa/i,
    BATTERIES: /^bat/i,
    POWER: /_psy_/i,
  }

  private _lscpu: LscpuUtil
  private _lsblk: LsblkUtil
  private data: object = {}
  private temperatureChips = new Set<string>()
  private config: ThinkPadThermal.Config

  constructor(config?: ThinkPadThermal.Config) {
    super('sensors', '-A', '-j')

    this._lscpu = new LscpuUtil()
    this._lsblk = new LsblkUtil()

    this.update(config)
  }

  // Sets the readings and the temperature-chip list together, in one synchronous step, so two
  // overlapping updates (there are two at startup) never pair one output's readings with the
  // other output's chip list.
  private load(output: string) {
    const json = JSON.parse(output)
    this.temperatureChips = SensorsUtil.findTemperatureChips(json)
    this.data = this.parse(json)
  }

  // Reduces `sensors -j` output (chip > feature > subfeature) to readings: a feature becomes
  // its *_input value, and a chip or feature with a single reading becomes that reading.
  // lm-sensors leaves out a subfeature it cannot read (e.g. the Wi-Fi sensor while the radio
  // is off), so a feature without *_input has no reading, even if its limits remain: it is
  // dropped (undefined) rather than shown as `{}` or as one of its limits.
  private parse(obj: object, nested = false) {
    if (typeof obj !== 'object' || obj === null) return undefined

    const keys = Object.keys(obj)

    if (keys.some((k) => typeof obj[k] === 'number')) {
      const input = keys.find((k) => SensorsUtil.IS.INPUT.test(k))
      return input === undefined ? undefined : obj[input]
    }

    const readings = keys.reduce((acc, key) => {
      const value = this.parse(obj[key], true)
      if (value !== undefined) acc[key] = value
      return acc
    }, {})

    if (!nested) return readings

    const left = Object.keys(readings)
    if (left.length === 0) return undefined
    return left.length === 1 ? readings[left[0] as string] : readings
  }

  // Chips whose readings are all temperatures (temp*_input). The Thermal group shows only
  // these: a chip such as acpi_fan (fan*_input) or a voltage chip (in*_input) is no thermometer.
  private static findTemperatureChips(json: object) {
    const chips = new Set<string>()
    for (const [chip, features] of Object.entries(json)) {
      const inputs = Object.values(features as object).flatMap((f) =>
        Object.keys(f as object).filter((k) => SensorsUtil.IS.INPUT.test(k))
      )
      if (
        inputs.length > 0 &&
        inputs.every((k) => SensorsUtil.IS.TEMP_INPUT.test(k))
      )
        chips.add(chip)
    }
    return chips
  }

  async update(config?: ThinkPadThermal.Config) {
    this.config = {
      ...this.config,
      ...config,
    }

    try {
      await super.execute(this.load.bind(this))
      const obj = SensorsUtil.NOTIFY.reduce((acc, key) => {
        acc[key] = this[key]
        return acc
      }, {})

      this.emit('updated', obj)
    } catch (error) {
      logError(error)
    }
  }

  private select(
    f: FilterFn<string>,
    r: ReduceFn<string, object>,
    key?: string
  ) {
    return Object.keys(key ? this.data[key] : this.data)
      .filter(f) //
      .reduce(r, {})
  }

  get cpu() {
    return this.select(
      (k) => SensorsUtil.IS.CPU.test(k),
      (acc, k) => {
        const name = this._lscpu.name(k)
        const value = { ...this.data[k] }

        for (const key of Object.keys(value)) {
          value[key] = ConsoleUtil.temperature(
            value[key],
            this.config.temperatureUnit
          )
        }

        acc[name] = value

        return acc
      }
    )
  }

  get hdd() {
    return this.select(
      (k) => SensorsUtil.IS.DRIVETEMP.test(k) || SensorsUtil.IS.NVME.test(k),
      (acc, k) => {
        const name = this._lsblk.name(k)
        let value = this.data[k]

        if (typeof value === 'object') {
          value = Math.max(...(Object.values(value) as number[]))
        }

        acc[name] = ConsoleUtil.temperature(value, this.config.temperatureUnit)

        return acc
      }
    )
  }

  get bat() {
    return this.select(
      (k) => SensorsUtil.IS.BATTERIES.test(k),
      (acc, k) => {
        acc[k] = this.data[k]
        return acc
      }
    )
  }

  get fan() {
    const key = Object.keys(this.data).find((k) =>
      SensorsUtil.IS.TPISA.test(k)
    ) as string

    return this.select(
      (k) => SensorsUtil.IS.FANS.test(k),
      (acc, k) => {
        acc[k] = ConsoleUtil.revs(this.data[key][k])
        return acc
      },
      key
    )
  }

  get other() {
    return this.select(
      (k) =>
        this.temperatureChips.has(k) &&
        Object.keys(SensorsUtil.IS).every(
          (check) => !SensorsUtil.IS[check].test(k)
        ),
      (acc, k) => {
        const value = this.data[k]
        acc[k] = ConsoleUtil.temperature(value, this.config.temperatureUnit)
        return acc
      }
    )
  }
}
