/*
Prototypes
Bored UI Buttons Club by Tyson Parks, 2021
*/

// MARK:
// MARK: INITIALIZATION
// import { Random } from './artBlocks/Random.js'
// import { Grid } from './ProtoLayerObjects.js'
// import { Direction } from './ProtoUtility.js'
// import { Store } from './ProtoStore.js'
// import { Shade } from './neuMark_I.js'

// Globals: sketchGlobals.js (xmlns, FRAME, frameSize, …)
// MARK: setup
// FUNC: setup()
function setup() {
  sizeFrame()
  noCanvas(frameSize.x, frameSize.y)

  if (typeof functionTestPrint === 'function') functionTestPrint()

  // Initialise ProtoBatch and build from the startup hash
  installArtworkRotationHooks()
  installArtworkRotationControls()
  installArtworkFullscreenControls()
  installArtworkSaveControls()
  // PostParams rotation applies once on cold load only — not on 'n' rebuilds,
  // so keyboard/viewport rotation persists across Chrome regen (NEUTRAL_RESET).
  if (typeof applyPostParamRotation === 'function') applyPostParamRotation(tokenData)
  protoBatch = new ProtoBatch()
  protoBatch.buildFromHash(tokenData.hash)
  // protoBatch.batchAnimationExport()

  //TESTING
  // createGUI()
}

// MARK: SETUP FUNCS
// FUNC: sizeFrame()
function sizeFrame() {
  let
    width = min(windowWidth, windowHeight / 2) * 1.1,
    height = width * 1.8

  frameSize = vert(width, height)
  DeBug.log('frameSize', frameSize)
}

// FUNC: setupPrefs()
function setupPrefs() {
  R = new Random()
  S = new Store()
  RuID = new Random()
  frameRate = 12
  arcSecond = PI
  ROT = 20 * arcSecond
  lightClock = {
    source: 'unix-epoch',
    epochMs: 0,
    arcSecondMs: arcSecond * 1000,
    arcSecondsPerRotation: 20,
    rotationDurationMs: ROT * 1000,
    maxHoldMs: ROT * 500,
    minChaseMs: arcSecond * 1000,
    maxChaseMs: ROT * 500,
    maxChaseSpeedRatio: 2,
    catchUpCoastRatio: 0.25,
    syncToleranceDeg: 0.15,
    userTapMinTravelDeg: 12,
    userTapStartSlopeRatio: 0.4,
  }
  animationController = new AnimationController(frameRate, lightClock)
}

// FUNC: setupFeatures()
function setupFeatures() {
  const features = calculateFeatures(tokenData)
  DeBug.log('FeatureSet', features)
  DeBug.log('$features', window.$features)
  DeBug.log('groups', features.groups)
  return features
}

// FUNC: setupColors()
function setupColors() {
  backgroundColor = achromic(0)
  frameColor = achromic(0.9)
}

// FUNC: setupBackground()
function setupBackground() {
  if (typeof window.ensureArtworkPageBackground === 'function') {
    window.ensureArtworkPageBackground()
  }
  BG = createDiv().id('BG')
    .size(windowWidth, windowHeight)
    .style('background', backgroundColor)
    .style('margin', 0)
    .style('display', 'flex')
    .style('flex-direction', 'column')
    .style('justify-content', 'space-evenly')
    .style('alignItems', 'center')
  FRAME = new Frame(BG)
}

//MARK: CLASS: ProtoMill
//CLASS: ProtoMill
// SIZE: 617 lines
class ProtoMill {
  F                     // Features
  grid
  minCellSize
  shaders
  // groups

  minInsetAmount
  minInsetScale
  gridRatio
  gridInsetScale

  constructor(features) {
    this.F = features
  }

  get outsetValue() { return this.F.enums.cellOutset.value }
  //METH: mkGrid()
  mkGrid() {
    //TODO: Tidy up path from setting inset multiplier to setting Frame style / cut size
    const
      //   isFlex = this.F.gridStyle === `Flexible`,
      x = this.F.x,
      y = this.F.y,
      cellOutset = this.F.enums.cellOutset.value

    this.grid = new Grid({
      protoParent: FRAME,
      gridSize: vert(x, y),
      insetScale: this.F.gridInsetScale,
      gridStyle: this.F.gridStyle,
      cellOutset: cellOutset
    })
    GRID = this.grid
    FRAME.setGrid(GRID)

    DeBug.log('GRID', GRID)
    DeBug.log('minCellWidth', GRID.minCellWidth)

    DeBug.log('this.F.enums.cellInset', this.F.enums.cellInset)
    const minInsetFromDepth = productionLimits.minCutDepth / GRID.minCellWidth
    this.minInsetAmount = max(
      minInsetFromDepth,
      max(.05, 1 / GRID.minCellWidth * this.F.enums.cellInset.value)
    )
    const minCellInsetAmount = this.minInsetAmount
    this.minInsetScale
      = 1 - minCellInsetAmount
    DeBug.log(`minInsetAmount`, minCellInsetAmount)
    DeBug.log(`this.minInsetScale`, this.minInsetScale)
    DeBug.log(`cellOutset`, cellOutset)
    const wallReserve = productionLimits.minCutDepth * 2
    const maxCellOutset = min(
      this.minInsetScale - minCellInsetAmount,
      max(GRID.minCellWidth - wallReserve, 0)
    )

    DeBug.log(`maxCellOutset`, maxCellOutset)
    this.grid.cellOutset
      = min(cellOutset, maxCellOutset)
    // = 1
    DeBug.log(`final cellOutset`, cellOutset)
    this.minCellSize = min(this.grid.cellSize.x, this.grid.cellSize.y)
    DeBug.log('Grid Cells', x, y)

  }
  //METH: mkGroups()
  mkGroups() {
    let G = this.grid
    this.F.groups.forEach((group, i) => {
      if (G.isFull) return
      const startCount = G.groups.length
      if (G.cellCount === 1) G.groupFromIndices(0)
      else {
        DeBug.log('group', group)
        G.seed(group.method, { coverage: group.coverage, minSize: group.minSize })
      }
      if (group.method !== 'Empty' && startCount === G.groups.length) {
        DeBug.log('regroup!', group)
        G.seed(group.method, { useAllTaken: true })
      }
      if (group.method === 'Empty'
        && (this.F.density === 'Some Availability' || G.cellCount > 160)
        && G.availableCells.length > G.takenCells.length) {
        {
          G.seed('Outline', { useAllTaken: true })
        }
      }
    })
  }
  //METH: nestleGroups()
  nestleGroups() {
    //NOTE: set outsetGroup
    DeBug.warn(`Groups OrdinalConnects`, this.grid.groups.map(g => g.ordinalConnections))
    const ordinalIndices = this.grid.groups.map((g, i) => {
      DeBug.log(`ordinalConnections`, i, g.hasOrdinalConnections)
      if (g.hasOrdinalConnections) return i
    }).compacted
    DeBug.log(`ordinalIndices`, ordinalIndices)
    // const useOrdinal = R.random_bool(0.25)
    // this.outsetIndex = !ordinalIndices.isEmpty && useOrdinal ? R.random_choice(ordinalIndices) : R.random_int(0, this.grid.groups.lastIndex)
    this.outsetIndex = !ordinalIndices.isEmpty ? R.random_choice(ordinalIndices) : R.random_int(0, this.grid.groups.lastIndex)
    DeBug.log(`outsetIndex`, this.outsetIndex)
    const outsetGroup = this.grid.groups[this.outsetIndex]
    DeBug.log(`outsetGroup`, outsetGroup)
    DeBug.log(`groups`, this.grid.groups)

    //NOTE: group perimeters
    DeBug.groupCollapsed(`createPerimiters`)
    //ARROW: groupPerimeters()
    const groupPerimeters = () => {
      this.grid.groups.forEach((g, i) => {
        let
          // varDir = R.random_choice([Direction.Cardinal, Direction.Cardinal, Direction.Horizontal, Direction.Vertical])
          varDir = Direction.Cardinal
        const dir = this.outsetIndex === i ? Direction.All : varDir
        g.createPerimiters(dir)
      })
    }

    groupPerimeters()

    //NOTE: pack spacing by moving shapes to outsetGroup
    if (this.F.cellOutset !== 'None') {
      // if (false) {
      //ARROW: converts()
      const converts = () => {
        // DeBug.log(`outsetGroup`, outsetGroup?.nonNeighborIslands?.map(i => [i.id, i.ordinalConnections]))
        let
          maxConxs,
          converts = outsetGroup?.nonNeighborIslands
        if (converts) {
          maxConxs = max(converts.map(i => i.ordinalConnections.length))
          maxConxs = R.random_int(0, maxConxs)
          // maxConxs = 0
          // DeBug.log(`maxConxs`, maxConxs)
          // converts = converts.filter(i => i.ordinalConnections.length <= maxConxs)
          converts
            // .sort((a, b) => a.neighborIslands.length - b.neighborIslands.length)
            .sort((a, b) => a.cells.length - b.cells.length)
          // .sort((a, b) => b.cells.length - a.cells.length)
        }
        return converts || []
      }

      DeBug.log(`outsetGroup`, outsetGroup?.nonNeighborIslands)
      let tempConverts = converts()

      DeBug.log(`converts`, tempConverts?.map(i => i.id))
      while (tempConverts.length > 0) {
        const
          isle = tempConverts.pop(),
          cells = isle.cells,
          group = this.grid.groupNamed(isle.groupID)

        DeBug.error(`converts`, converts().map(i => i.id))
        DeBug.warn(`processing:`, isle.id)

        group.cells = group.cells.exclude(cells, `id`)
        group.perimeterIslands = group.perimeterIslands.exclude(isle, `id`)
        // this.grid.assignCells(cells, outsetGroup.id)
        outsetGroup.cells = outsetGroup.cells.union(isle.cells, `id`)
        outsetGroup.perimeterIslands = outsetGroup.perimeterIslands.union(isle, `id`)
        isle.groupID = outsetGroup.id
        tempConverts = converts()
        DeBug.log(`updated converts`, tempConverts?.map(i => i.id))
      }
    }
    DeBug.error(`outsetGroup`, outsetGroup)

    //NOTE: remove empty groups
    this.grid.groups.forEach((g, i) => {
      if (g.cells.isEmpty) {
        this.grid.groups[i] = undefined
        if (i < this.outsetIndex) this.outsetIndex--
      }
    })
    this.grid.groups = this.grid.groups.compacted

    DeBug.groupEnd()
    DeBug.log(``)

    DeBug.error(`  ######################   `)

    DeBug.group(`nestleShapes`)
    // DeBug.groupCollapsed(`nestleShapes`)
    GRID.nestleShapes(0)
    DeBug.groupEnd()

    DeBug.error(`  ######################   `)
    DeBug.log(``)
  }
  //METH: cutGroups()
  cutGroups() {
    DeBug.warn(`cutGroups`)
    //NOTE: useDirect:  x > 3,
    //NOTE: useOrdinals: only square, cellOutset < .2, group: no outsetShade cuts, minThickness > 1
    const
      groups = this.grid.groups,
      dirCuts = this.F.enums.linearCuts.value,
      useReDirect
        // = false,
        = dirCuts > 0,
      count = this.grid.groupCount - 1
    let
      directions = range(0, count).array(),
      reDirects
    DeBug.log(`useReDirect`, useReDirect)

    if (useReDirect) {
      let reDirectCount = dirCuts === 1 ? 1 : R.random_int(1, count)
      DeBug.log(`reDirectCount`, reDirectCount)
      reDirects = directions
        .filter(i => i !== this.outsetIndex)
        .filter(i => !groups[i].hasOnlySingles)
        .randReduce(reDirectCount)
        .map(i => {
          const group = groups[i]
          let options = [Direction.Horizontal, Direction.Vertical,],
            dir
          //FIXME: finish implementations for adding Directions based upon thicknesses, and cutTypes (hasInsetCut) for _Ordinal Directions
          if (group.hasOnlyVertLines) dir = reDirectCount > 2 ? options[1] : options[0]
          else if (group.hasOnlyHorLines) dir = reDirectCount > 2 ? options[0] : options[1]
          else {
            const fGroup = this.F.groups[i],
              profile = new Profile(fGroup.style, fGroup.type !== `Additive`)
            if (
              group.cellBounds.maxCellThickness > 2
              && this.outsetValue + this.minInsetAmount <= 0.25
              && !groups[this.outsetIndex].hasOrdinalConnections
              && profile.hasInsetShade
            ) {
              DeBug.log(`group.cuts`, group.cuts.profile)
              const ordOptions = [Direction.PosOrdinal, Direction.NegOrdinal]
              options = reDirectCount > 2 ? ordOptions : [...options, ...ordOptions]
              if (reDirectCount > 3) options = [...options, Direction.Cardinal]
            }
            dir = R.random_choice(options)
          }
          DeBug.log(`options`, options.map(d => d.name))
          DeBug.log(`dir`, dir.name)
          return [i, dir]
        })
      DeBug.log(`reDirects`, reDirects)
    }

    DeBug.log(`directions`, directions)
    directions = directions.map(i => {
      const dir = i === this.outsetIndex ? Direction.All : Direction.Cardinal,
        reDir = useReDirect ? reDirects.find(d => d[0] === i) : Direction.Cardinal
      return reDir ? reDir : [i, dir]
    })
    DeBug.log(`directions`, directions)
    DeBug.log(`directions`, directions.map(d => d[1]?.name || `Undefined`))

    this.grid.groups.forEach((g, i) => {
      // if (i > 1) return                                                         //TESTING: reduce layer draws
      const
        group = this.F.groups[i],
        makeInsideCut = this.F.insideCuts === `True`
      let
        primeCut = new Profile(group.style, group.type !== `Additive`),
        insideStyle, insideCutAmount

      if (makeInsideCut) {
        insideStyle = this.F.insideCutStyle
        const bandLoft = primeCut.hasInsetShade ? this.minInsetScale : 1 - this.minInsetScale
        if (insideStyle === `Cyma Recta`) insideCutAmount = min(2, ProtoCut.maxCascadeSteps(bandLoft, this.minCellSize))
        else {
          this.F.enums.insideCutAmount.feature(R)
          const insideCutDiv = this.F.enums.insideCutAmount.value
          insideCutAmount = R.random_int(2, floor(this.minCellSize * (1 + this.grid.cellOutset) / insideCutDiv))
          insideCutAmount = min(insideCutAmount, ProtoCut.maxCascadeSteps(bandLoft, this.minCellSize))
        }
        DeBug.log(`insideCutAmount`, insideCutAmount)
      }

      //MARK: Primary Cut
      g.cutIslands({
        profile: primeCut,
        isOutsetCut: this.outsetIndex === i,
        layerStart: primeCut.hasInsetShade ? this.minInsetScale * 1 : 1 * 1,
        amount: this.outsetIndex === i && makeInsideCut ? insideCutAmount : 1,
        direction: directions[i][1],
        insideCutStyle: insideStyle,
      })
      //MARK: Fail Cut
      const failCut = false
      if (failCut) {
        const overlay = R.random_choice([
          primeCut.channel,
          primeCut.wave,
          // primeCut.cyma
        ])
        g.cutIslands({
          profile: overlay,
          isOutsetCut: this.outsetIndex === i,
          layerStart: primeCut.hasInsetShade ? this.minInsetScale * 1 : 1 * 1,
          amount: this.outsetIndex === i && makeInsideCut ? insideCutAmount : 1,
          direction: directions[i][1],
          insideCutStyle: insideStyle,
        })
      }
    })
  }
  //METH: mkFrame()
  mkFrame() {
    // FRAME ONLY
    // if(p.last == jIn/rIn)      { inset or torus outer edge }
    // if(p.last == iIn)     { convert to iOut }
    // if (p.first == iIn/rIn/ )  { inset or jIn inner edge OR FIX FRAME shadows}
    // ALL USES
    // if(iOut->iIn, iOut->jIn)   { inset or torus between }
    // if(iOut->rOut)             { BAN or inset between or combine shadows }   // 
    // if(jOut->iIn, jOut->jIn)   { inset or torus between }
    // if(jOut->rOut)             { BAN or inset between or blur to make sOut } // cyma reversa
    // if(rIn->iIn)               { BAN or inset between or combine shadows }   // 
    // if(rIn->jIn)               { BAN or inset between or blur to make sIn }  // cyma reversa
    // if(rIn->rOut)              { inset or scoop between

    const
      widthVal = this.F.enums.frameWidth.value,
      frameWidth = this.F.calcdFrameWidth

    DeBug.warn(`FeatureSet`, this.F)
    DeBug.log(`frameWidth:`, this.F.frameWidth)
    DeBug.log(`frameWidth val:`, this.F.enums.frameWidth)
    DeBug.log(`frameWidth val:`, this.F.enums.frameWidth.value)
    DeBug.log(` calculated frameWidth`, frameWidth)

    // profiles
    let profiles = new OpArray(+this.F.frameDivs).fill(0)             // create array from frameDivs amount
      .map((u, i, a) => {
        if (i === a.lastIndex) { this.F.enums.frameProfiles.removeOptions([`iIn`, `iOut`, `Flat`]) }
        return this.F.enums.frameProfiles.feature(R)
      })         // randomly populate with Profiles from frameProfiles
    DeBug.log(`profiles:`, profiles)
    const profCount = profiles.length
    DeBug.log(`profCount:`, profCount)

    //spacing
    let spacing = this.F.enums.frameSpacing.value                     // get frameSpacing value
    DeBug.log(`spacing initial:`, spacing)
    if (spacing === 1 || spacing < profCount) spacing = profCount     // if spacing = 'Whole' then use frameDivs amount

    DeBug.log(`spacing:`, spacing)
    let spaces = range(0, 1).subRanges(spacing)                       // create subRanges in 0-1 from spacing
    // DeBug.log(`spaces start/end`, spaces[0].start, spaces[0].end)
    DeBug.log(`spaces:`, spaces)

    //ARROW: spaceWidth(i) : calculate current space width
    const spaceWidth = (i) => spaces[i].size * frameWidth

    //ARROW: randInset() : calculate random harmonic inset amount
    const randInset = (spaceIndex, minDenom = 3, maxDenom = widthVal * 4) => {
      // const maxSize = 2 / spaceWidth(spaceIndex)
      let maxSize = abs(1 - 2 / spaceWidth(spaceIndex))
      maxSize = maxSize > .1 ? maxSize : 1 - maxSize
      DeBug.log(`spaceWidth(spaceIndex)`, spaceWidth(spaceIndex))
      DeBug.log(`maxSize`, maxSize)
      const inset = min(maxSize, 1 - 1 / max(4, ceil(R.random_num(minDenom, maxDenom))))
      DeBug.log(`new randInset`, inset)
      return inset
    }

    // difference between spacing and profile count
    const dif = spacing - profCount
    DeBug.log(`dif:`, dif)
    if (dif) {
      DeBug.log(`there is a dif of:`, dif)
      if (profCount === 1) {
        spaces = [range((R.random_int(1, spacing - 1) / spacing), 1)]
        DeBug.log(`spaces after dif`, spaces[0])
      } else {
        let combines = range(1, spacing - 1).array()
        DeBug.log(`combines`, combines)
        // englarge inner frame layer
        const enlargeInner = R.random_bool(0.5)
        if (enlargeInner) {
          DeBug.log(`englarge inner layer`)
          combines = combines.slice(0, dif)
        } else {
          DeBug.log(`random layer enlarge`)
          combines = combines
            .randReduce(dif / (spacing - 1))
        }

        DeBug.log(`combines after`, combines)
        let removals = []
        combines.forEach(c => {
          const
            startIndex = c - 1,
            start = spaces[startIndex],
            end = spaces[c],
            replace = range(start.start, end.end)
          spaces[c] = replace
          removals.push(startIndex)
        })
        DeBug.log(`removals`, removals)
        removals.forEach(r => spaces[r] = undefined)
        DeBug.log(`updated spaces:`, spaces)
        spaces = spaces.compacted
      }
    }
    // DeBug.log(`spaces after dif: start/end`, spaces[0].start, spaces[0].end)
    DeBug.log(`spaces after:`, spaces[0])

    //cascades
    const cascadeCount = this.F.enums.frameCascades.value                 // get frameCascades value
    DeBug.log(`cascadeCount`, cascadeCount / profCount)
    let cascades
    if (cascadeCount > 0) {                                               // create cascades [[index,amount]]
      cascades = range(0, profCount - 1).array()                          // create index array from profiles
      DeBug.log(`cascades original`, cascades)
      cascades = cascades
        .filter((e, i) => {
          DeBug.log(`rangeSize`, spaces[e].size)
          DeBug.log(`SpaceWidth`, e, spaceWidth(e))
          return spaceWidth(e) > 5
        })                                                                // remove spaces that are too small
      DeBug.log(`cascades filtered`, cascades)
      if (cascades.length > 1) cascades = cascades.randReduce(cascadeCount / profCount)  // randomly reduce to cascadeCount amount
    }

    DeBug.log(`cascadeCount:`, cascadeCount)
    DeBug.log(`cascades:`, cascades)
    DeBug.log(`widthVal`, widthVal)

    //ARROW: removeFlats()
    const removeFlats = () => {
      profiles.forEach((p, i, a) => {
        let hasCascade = cascades?.includes(i)

        if (p === `Flat`) {
          // DeBug.warn(`trying to flatten!`)
          spaces[i] = undefined
          spaces = spaces.compacted
          if (!hasCascade) {
            cascades?.forEach((c, idx) => { if (c > i) cascades[idx] -= 1 })
          }
          a[i] = undefined
        }
        // DeBug.log(`profiles`, profiles)
        // DeBug.log(`spaces`, spaces)
        // DeBug.log(`cascades`, cascades)
      })
      profiles = profiles.compacted
    }

    removeFlats()
    // DeBug.log(`spaces after removeFlats(): start/end`, spaces[0].start, spaces[0].end)
    DeBug.log('')
    DeBug.warn('Processing Profiles')
    DeBug.log(`profiles`, profiles)

    profiles = profiles
      .map((p, i, a) => {
        DeBug.error(`profile ${i}:`, p)
        DeBug.log(`spaces`, spaces[0], spaces[1])
        let
          space = spaces[i],
          hasCascade = cascades?.includes(i),
          start = space.start,
          end = space.end,
          startInset = false

        DeBug.log(`space`, space)

        //ARROW: gap()
        const gap = () => space.end - space.start

        //ARROW: insetStart()
        const insetStart = (min, max) => {
          const inset = randInset(i, min, max)
          DeBug.error(`insetStart()`, inset)
          DeBug.log(`space.size`, space.size)
          spaces[i].start = end - space.size * inset
        }

        //ARROW: insetEnd()
        const insetEnd = (min = false) => {
          if (min) {
            DeBug.error(`insetEnd() using min`, start, end, i, spaceWidth(i))
            spaces[i].end = space.end - 1.5 / spaceWidth(i)
          }
          else {
            let inset = randInset(i)
            DeBug.error(`insetEnd()`, inset)
            spaces[i].end = start + space.size * inset
          }
        }

        //ARROW: setToFlat()
        const setToFlat = () => p = `Flat`

        //ARROW: randFlatOrInset()
        const randFlatOrInset = () => {
          const inset = R.random_bool(2 / 3)
          if (inset) { insetStart() } else { setToFlat() }
        }

        DeBug.warn(`initial Start/End`, space.start, space.end)

        let makeSpace
        // innermost cut processing
        if (i === 0) {
          DeBug.warn(`processing innermost`, p)
          makeSpace = start < 0.1
          if (p === `iIn` || p === `rIn`) {
            // inset
            if (widthVal < 2) {
              if (profCount > 1) {
                setToFlat()
              } else {
                p = p === `iIn` ? `jOut` : `rOut`
              }
            } else {
              if (gap() > .5 * profCount) insetStart()

              DeBug.warn('new start:', spaces[i])
            }
          }
          // random make more space in middle
          if (widthVal > 1
            // && gap() < .5 / profCount
          ) {
            DeBug.warn(`makeSpace`, makeSpace)
            makeSpace = makeSpace ? R.random_bool(2 / 3) : false
            // const makeSpace = cascadeCount > 0 ? R.random_bool(1 / 3) : R.random_bool(2 / 3)
            if (makeSpace) {
              DeBug.log(`making inner space!`)
              // insetStart()
              insetStart(1.25, 4)
              startInset = true
            }
          }

        }
        // outermost cut processing
        if (i === profiles.lastIndex) {
          if (p === `iIn`) p = `iOut`                           // iIn will cast a false shadow from nothing
          if (p === `jIn` || p === `rIn`) {                     // jIn/rIn are hard to read without an outside reference line
            // inset
            if (widthVal < 2) p = p === `jIn` ? `jOut` : `rOut`
            else {
              DeBug.warn('new end, startInset', startInset)
              const min = startInset ? true : R.random_bool(.5)
              insetEnd(min)
            }
          }
        }

        // cut combo processing
        if (i > 0) {
          let prev = profiles[i - 1]
          DeBug.log(`profiles`, profiles)
          DeBug.log(`this`, p)
          DeBug.log(`prev`, prev)
          DeBug.log(`hasCascade`, hasCascade)
          if (p === `iOut`) {
            if (prev === `iIn` || prev === `jIn`) insetStart()
            if (prev === `rOut`) randFlatOrInset()
          }
          if (p === `jOut`) {
            if (prev === `iIn` || prev === `jIn`) insetStart()
            if (prev === `rOut`) randFlatOrInset()
          }
          if (p === `rIn`) {
            if (prev === `rOut`) insetStart()
            if (prev === `iIn` || prev === `jIn`) randFlatOrInset()
          }
        }

        return p
      })
      .compacted
    removeFlats()
    // DeBug.log(`spaces after profiles.compacted: start/end`, spaces[0].start, spaces[0].end)

    let cuts = profiles
      .map((p, i, a) => {
        // DeBug.log(profiles)
        // DeBug.log(`spaces after`)
        let
          space = spaces[i],
          hasCascade = cascades?.includes(i),
          start = space.start,
          end = space.end,
          amount = 1

        if (hasCascade) {
          const
            bandLoft = end - start,
            maxByDepth = ProtoCut.maxCascadeSteps(bandLoft, this.minCellSize),
            maxByWidth = max(2, floor(spaceWidth(i) / 1.5)),
            maxAmount = min(maxByDepth, maxByWidth)
          if (maxAmount >= 2) amount = R.random_int(2, maxAmount)
        }

        DeBug.warn(`space`, space)
        DeBug.warn(`hasCascade`, hasCascade)
        DeBug.warn(`amount`, amount)
        DeBug.warn(`calculated inset Start/End`, start, end)

        return p === `Flat` ? undefined : {
          profile: p,
          start: start,
          end: end,
          amount: amount
        }
      })
    DeBug.log(`cuts`, cuts)

    // § 9.14.8 — if outermost cut is rIn and doesn't reach the frame edge,
    // force it to extend all the way to the edge
    const lastCut = cuts.findLast(c => c !== undefined)
    if (lastCut?.profile === `rIn` && lastCut.end < 1) {
      DeBug.warn(`§ 9.14.8: extending rIn end from ${lastCut.end} to 1`)
      lastCut.end = 1
    }

    // // § 9.14.8 — alt: append a thin rOut cap to fill the gap with visible shading
    // const lastCut = cuts.findLast(c => c !== undefined)
    // if (lastCut?.profile === `rIn` && lastCut.end < 1) {
    //   DeBug.warn(`§ 9.14.8: adding rOut cap from ${lastCut.end} to 1`)
    //   cuts.push({
    //     profile: `rOut`,
    //     start: lastCut.end,
    //     end: 1,
    //     amount: 1,
    //   })
    // }

    return cuts
  }
  //METH: mkPrototype()
  mkPrototype() {
    //                                                                  //NOTE: 1. Create Grid
    DeBug.groupCollapsed(`mkGrid()`)
    this.mkGrid()
    DeBug.log(`mill.grid.`, this.grid.gridSize)
    const minInsetScale = this.minInsetScale
    DeBug.groupEnd()
    //                                                                  //NOTE: 2. Populate Groups
    DeBug.groupCollapsed(`Populate Groups`)
    this.mkGroups()
    DeBug.groupEnd()
    //                                                                  //NOTE: 3. Nestle Groups
    DeBug.groupCollapsed(`Nestle Groups`)
    // DeBug.group(`Nestle Groups`)
    this.nestleGroups()
    DeBug.groupEnd()
    //                                                                  //NOTE: 4. Cut Groups/Islands
    DeBug.groupCollapsed(`Cut Groups`)
    // DeBug.group(`Cut Groups`)
    this.cutGroups()
    // DeBug.log(`takenCells`, this.grid.takenCells.map(c => c.index))
    DeBug.groupEnd()
    DeBug.log(``)
    //                                                                  //NOTE: 5. Make Frame
    DeBug.groupCollapsed(`Make Frame`)
    DeBug.groupCollapsed(`mill.mkFrame()`)
    const frameCuts = this.mkFrame()
    DeBug.groupEnd()
    DeBug.groupCollapsed(`FRAME.setBackGridGroup`)
    this.grid.protoParent.setBackGridGroup(0, true, frameCuts, this.minInsetAmount)
    DeBug.groupEnd()
    DeBug.groupEnd()
    DeBug.log(``)

    DeBug.error(`GRID`, this.grid.shapeGroups)
    DeBug.error(`backGrid`, this.grid.backGrid.shapeGroups)

    this.grid.shapeGroups.forEach(shgrp => shgrp.drawElement())
    this.grid.backGrid.shapeGroups.forEach(shgrp => shgrp.drawElement())

    // DeBug.error(`S.Cuts`, S.Cuts)

    S.Cuts.db.map(c => c[1]).forEach(c => c.setLayouts())

    // DeBug.log(group1.perimeterIslands[1].subIslands[0].shapes[0].insetSubShapes)
    // this.grid.protoParent.backGrid.showCellsDebug()
    // this.grid.protoParent.backGrid.showPerimeterShapesDebug()
    // this.grid.protoParent.backGrid.showShapeGroupsDebug(false)
    // this.grid.protoParent.backGrid.showMasksDebug()
    // this.grid.showCellsDebug()
    // this.grid.showPerimeterShapesDebug()
    // this.grid.showShapesDebug()
    // this.grid.showShapeGroupsDebug()
    // this.grid.showMasksDebug()                     // § 9.13.7 Step 1: verified — mask shapes correct
    // this.grid.showFinalMasksDebug()
    // this.grid.showFrameRate(animationController)
    // this.grid.showSizeGrid(4)
    // UnitRefined test harness → archive/SegPath-unitRefined.js

    // DeBug.log(`  ######################   `)
    // DeBug.error(`GRID`, this.grid.shapeGroups)
    // DeBug.error(`backGrid`, this.grid.backGrid.shapeGroups)
    // console.log('hash', tokenData.hash)
    // console.log(`Features`, this.F)
    // console.log('all ProtoLayers', S.allLayers)
    // console.log(`GRID`, this.grid)
    // console.warn(`FRAME Cuts`, this.grid.protoParent.backGroup.cuts)

    DeBug.warn(`InsideCuts`, this.F.insideCuts)
    DeBug.warn(`Linear Cuts`, this.F.linearCuts)
    DeBug.log(`Mill`, this)
    DeBug.warn(`cellSize`, this.grid.cellSize)
    DeBug.warn(`GRID cells`, this.F.x, this.F.y)
    DeBug.error(`F.groups`, this.F.groups)
    DeBug.error(`mill.grid.groups`, this.grid.groups)
    DeBug.warn(`uniformCutsStyle`, this.F.uniformCutsStyle)
    DeBug.warn(`extraGroups avail`, this.F.enums.extraGroups.options)
    DeBug.warn(`Islands needMask, canIset`, this.grid.perimeterIslands
      .sortedBy(['id'])
      .map(i => [i.id, i.needsMask, i.canInset]))
    // DeBug.warn(`GRID cells`, gridSize)
    DeBug.warn(`minInsetScale`, minInsetScale)
    // DeBug.warn(`minInsetAmount`, (1 - minInsetScale) * this.grid.minCellWidth)
    DeBug.warn(`minInsetAmount`, this.minInsetAmount)
    DeBug.warn(`BGRID`, this.grid.backGrid)
    DeBug.warn(`GRID Ratio: ${this.gridRatio / 2}:1`)
    // DeBug.warn(`gridInsetScale:`, this.gridInsetScale)
    DeBug.warn(`GRID.insetAmount.x:`, this.grid.insetAmount.x)
    DeBug.warn(`GRID size:`, this.grid.insetSize)
    DeBug.warn(`Groups OrdinalConnects`, this.grid.groups.map(g => g.ordinalConnections))
    // DeBug.error(`cellSpansBetween`, this.grid.cellSpanBetween(0, 161))
    DeBug.error(`filters`, S.Effects.db)

    DeBug.warn(`FRAME.backGroup.padding:`, this.grid.protoParent.backGroup.padding)
    // DeBug.log(this.grid.cellRows.flat().map(cell => cell.center))
    DeBug.warn('ShapeGroups', this.grid.shapeGroups.map(sg => [sg.id, sg.shapes]))
  }
}

// MARK: DRAWING FUNCS
// Canonical screen-space light: 90° = top / "from above". Bottom = +180°.
// Independent of artwork rotation (local shadAngle is compensated from this).
const ARTWORK_CANONICAL_SCREEN_LIGHT_DEG = 90

// FUNC: startAnimationLoop()
function startAnimationLoop({ userInitiated = false } = {}) {
  if (window.SafariCompat?.capabilities?.lightAnimation === false) return
  if (globalControls.animated) return     // Don't start if already running
  if (!animationController?.startClockSync) return
  globalControls.animated = true
  animationController.startClockSync({ userInitiated })
  animationController.globalAnimation()
  if (typeof onLightAnimationStarted === 'function') onLightAnimationStarted()
}

// FUNC: stopAnimationLoop()
function stopAnimationLoop() {
  if (animationController?.stop) {
    animationController.stop()
  } else {
    globalControls.animated = false
  }
  if (typeof onLightAnimationStopped === 'function') onLightAnimationStopped()
}

// Stop light animation (if any) and snap screen-space light to an absolute angle.
// Idempotent. Resume-via-click chases from this orientation (no jump).
function stopAnimationLoopAndSetScreenLight(screenAngle = ARTWORK_CANONICAL_SCREEN_LIGHT_DEG) {
  const angle = ((Number(screenAngle) % 360) + 360) % 360
  if (animationController?.stop) {
    animationController.stop({ resetLight: true, screenAngle: angle })
  } else {
    // Fallback when the controller is unavailable (e.g. mid-teardown).
    globalControls.animated = false
    if (typeof noteArtworkScreenLightAngle === 'function') noteArtworkScreenLightAngle(angle)
    const visual = typeof resolveArtworkVisualAngle === 'function'
      ? resolveArtworkVisualAngle()
      : 0
    globalControls.shadAngle = typeof artworkLocalLightAngleFor === 'function'
      ? artworkLocalLightAngleFor(angle, visual)
      : angle
    if (typeof updateArtworkRotationLight === 'function') {
      updateArtworkRotationLight(visual)
    }
  }
  if (typeof onLightAnimationStopped === 'function') onLightAnimationStopped()
}

function stopAnimationLoopAndResetLight() {
  stopAnimationLoopAndSetScreenLight(ARTWORK_CANONICAL_SCREEN_LIGHT_DEG)
}

function setCanonicalScreenLightOrientation() {
  stopAnimationLoopAndSetScreenLight(ARTWORK_CANONICAL_SCREEN_LIGHT_DEG)
}

function setBottomScreenLightOrientation() {
  stopAnimationLoopAndSetScreenLight(ARTWORK_CANONICAL_SCREEN_LIGHT_DEG + 180)
}

// // FUNC: shadeAnimation()
function shadeAnimation() {
  if (typeof activateLightAnimation === 'function') {
    void activateLightAnimation()
    return
  }
  if (typeof isArtworkActionBlocked === 'function' && isArtworkActionBlocked('light')) return
  if (typeof window.isArtworkInteractionReady === 'function' && !window.isArtworkInteractionReady()) return
  if (window.SafariCompat?.capabilities?.lightAnimation === false) return
  if (globalControls.animated) stopAnimationLoop()
  else startAnimationLoop({ userInitiated: true })
}


// MARK: GLOBAL FUNCS
let _cardinalLayoutKey = ''

// FUNC: windowResized()
function windowResized() {
  sizeFrame()
  BG.size(windowWidth, windowHeight)
  syncArtworkRotationToViewport()
  if (typeof usesCardinalRotation === 'function' && usesCardinalRotation()) {
    const nextKey = `${frameSize?.x}|${frameSize?.y}|${window.devicePixelRatio || 1}`
    if (_cardinalLayoutKey && _cardinalLayoutKey !== nextKey) {
      window.SafariCardinalBuffers?.invalidateCardinalBuffers?.()
    }
    _cardinalLayoutKey = nextKey
    // Rebake lazily on next rotate — no eager background bake on resize.
  }
  if (typeof positionRegenBtn === 'function') positionRegenBtn()
}
